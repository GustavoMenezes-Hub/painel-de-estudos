import json
import os
import unittest
from contextlib import closing
from io import BytesIO
from unittest.mock import MagicMock, patch

from PIL import Image
from werkzeug.test import EnvironBuilder


ROTA = "/api/usuarios/me/foto"
OBJETO = "/storage/v1/object/fotos-perfil/usuarios/42/avatar.jpg"
BUCKET = "/storage/v1/bucket/fotos-perfil"
URL_ASSINADA = "/object/sign/fotos-perfil/usuarios/42/avatar.jpg?token=simulado"
CHAVE_FICTICIA = "sb_secret_teste"


class FotoPerfil(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch("dotenv.load_dotenv"), patch.dict(os.environ, SECRET_KEY="chave-local-de-teste"):
            from src.app import app
        cls.app = app

    def setUp(self):
        from src.auth.security import gerar_token

        self.client = self.app.test_client()
        with self.app.app_context():
            self.bearer = {"Authorization": "Bearer " + gerar_token(42, 1)}
        self.enterContext(patch.dict(os.environ, SUPABASE_URL="https://storage.invalid",
                                     SUPABASE_SECRET_KEY=CHAVE_FICTICIA, SUPABASE_AVATAR_BUCKET="fotos-perfil"))
        self.enterContext(patch("src.usuarios.usuarios_repository.versao_token", return_value=1))
        self.enterContext(patch("psycopg2.connect", side_effect=AssertionError("Conexão PostgreSQL inesperada")))
        self.conexao = self.enterContext(patch("src.usuarios.foto_storage.HTTPSConnection"))
        self.http = self.conexao.return_value
        self.simular_resposta(200, {})

    def simular_respostas(self, *respostas):
        contextos = []
        for status, dados in respostas:
            contexto = MagicMock()
            resposta = contexto.__enter__.return_value
            resposta.status = status
            resposta.read.return_value = json.dumps(dados).encode()
            contextos.append(contexto)
        self.http.getresponse.side_effect = contextos

    def simular_resposta(self, status, dados):
        self.simular_respostas((status, dados))

    def enviar(self, dados):
        with closing(EnvironBuilder(path=ROTA + "?id_usuario=99", method="PUT", headers=self.bearer,
                                    data={"foto": (dados, "outro-usuario.txt")})) as builder:
            ambiente = builder.get_environ()
            with ambiente["wsgi.input"]:
                return self.client.open(ambiente)

    def test_upload_valido_substitui_e_normaliza_para_jpeg(self):
        for formato in ("PNG", "JPEG", "WEBP"):
            with self.subTest(formato=formato):
                dados = BytesIO()
                Image.new("RGB", (1024, 400), "blue").save(dados, formato, compress_level=0)
                if formato == "PNG":
                    self.assertGreater(dados.tell(), 1024 * 1024)
                dados.seek(0)
                self.http.request.reset_mock()
                self.simular_respostas((200, {"public": False}), (200, {}))
                self.assertEqual(self.enviar(dados).status_code, 204)
                self.http.request.assert_any_call("GET", BUCKET, body=None, headers={"apikey": CHAVE_FICTICIA})
                args, kwargs = self.http.request.call_args
                self.assertEqual(args, ("POST", OBJETO))
                self.assertEqual(kwargs["headers"], {
                    "apikey": CHAVE_FICTICIA, "Content-Type": "image/jpeg", "x-upsert": "true",
                    "Cache-Control": "max-age=0",
                })
                with Image.open(BytesIO(kwargs["body"])) as jpeg:
                    self.assertEqual((jpeg.format, jpeg.size), ("JPEG", (512, 200)))

    def test_upload_recusa_bucket_publico(self):
        dados = BytesIO()
        Image.new("RGB", (32, 32)).save(dados, "PNG")
        dados.seek(0)
        self.simular_resposta(200, {"public": True})
        self.assertEqual(self.enviar(dados).status_code, 503)
        self.http.request.assert_called_once_with("GET", BUCKET, body=None, headers={"apikey": CHAVE_FICTICIA})

    def test_rejeita_arquivo_invalido_e_dimensoes_excessivas(self):
        imagem_grande = BytesIO()
        Image.new("RGB", (9000, 2)).save(imagem_grande, "PNG")
        imagem_grande.seek(0)
        self.assertEqual(self.enviar(BytesIO(b"\xff\xd8\xffarquivo invalido")).status_code, 400)
        self.assertEqual(self.enviar(imagem_grande).status_code, 400)
        self.assertEqual(self.client.put(ROTA, headers=self.bearer, json={}).status_code, 415)
        self.conexao.assert_not_called()

    def test_rejeita_arquivo_e_corpo_acima_dos_limites(self):
        for tamanho in (2 * 1024 * 1024 + 1, 3 * 1024 * 1024):
            with self.subTest(tamanho=tamanho):
                self.assertEqual(self.enviar(BytesIO(b"x" * tamanho)).status_code, 413)
        resposta = self.client.post("/api/login", json={"email": "x" * (1024 * 1024)})
        self.assertEqual(resposta.status_code, 413)
        self.conexao.assert_not_called()

    def test_recupera_url_assinada_sem_cache(self):
        self.simular_resposta(200, {"signedURL": URL_ASSINADA})
        resposta = self.client.get(ROTA, headers=self.bearer)
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.get_json(), {"url": "https://storage.invalid/storage/v1" + URL_ASSINADA})
        self.assertEqual(resposta.headers["Cache-Control"], "no-store")
        self.http.request.assert_called_once_with(
            "POST", OBJETO.replace("/object/", "/object/sign/"), body=b'{"expiresIn":300}',
            headers={"apikey": CHAVE_FICTICIA, "Content-Type": "application/json"},
        )

    def test_ausencia_confirmada_pelo_storage(self):
        for dados in ({"code": "NoSuchKey"}, {"error": "not_found", "message": "Object not found"}):
            with self.subTest(dados=dados):
                self.simular_respostas((404, dados), (200, {"public": False}))
                resposta = self.client.get(ROTA, headers=self.bearer)
                self.assertEqual((resposta.status_code, resposta.get_json()), (200, {"url": None}))
                self.assertEqual(resposta.headers["Cache-Control"], "no-store")

    def test_exclusao_idempotente(self):
        for status, dados in ((200, {}), (404, {"code": "NoSuchKey"})):
            with self.subTest(status=status):
                self.http.request.reset_mock()
                self.simular_respostas((status, dados), (200, {"public": False}))
                self.assertEqual(self.client.delete(ROTA, headers=self.bearer).status_code, 204)
                self.http.request.assert_any_call("DELETE", OBJETO, body=None, headers={"apikey": CHAVE_FICTICIA})

    def test_falhas_do_storage_e_resposta_invalida_retornam_503(self):
        for status, dados in ((404, {"code": "NoSuchBucket"}), (404, {}), (403, {}), (500, {}),
                              (200, {}), (200, {"signedURL": "https://outro.invalid/"})):
            with self.subTest(status=status, dados=dados):
                self.simular_resposta(status, dados)
                resposta = self.client.get(ROTA, headers=self.bearer)
                self.assertEqual(resposta.status_code, 503)
                self.assertIn("erro", resposta.get_json())
        self.simular_respostas((404, {"code": "NoSuchKey"}), (404, {"code": "NoSuchBucket"}))
        self.assertEqual(self.client.get(ROTA, headers=self.bearer).status_code, 503)
        self.http.request.side_effect = TimeoutError()
        self.assertEqual(self.client.get(ROTA, headers=self.bearer).status_code, 503)
        self.assertEqual(self.client.delete(ROTA, headers=self.bearer).status_code, 503)

    def test_credencial_legada_nao_e_enviada(self):
        with patch.dict(os.environ, SUPABASE_SECRET_KEY="chave-legada-ficticia"):
            self.assertEqual(self.client.get(ROTA, headers=self.bearer).status_code, 503)
        self.conexao.assert_not_called()

    def test_rotas_exigem_bearer_valido(self):
        for metodo in ("PUT", "GET", "DELETE"):
            with self.subTest(metodo=metodo):
                self.assertEqual(self.client.open(ROTA, method=metodo).status_code, 401)
                resposta = self.client.open(ROTA, method=metodo, headers={"Authorization": "Bearer invalido"})
                self.assertEqual(resposta.status_code, 401)
        self.conexao.assert_not_called()

    def test_contrato_swagger(self):
        operacoes = self.client.get("/apispec_1.json").get_json()["paths"][ROTA]
        for metodo in ("put", "get", "delete"):
            self.assertEqual(operacoes[metodo]["security"], [{"Bearer": []}])
        self.assertEqual(operacoes["put"]["consumes"], ["multipart/form-data"])
        self.assertEqual(operacoes["put"]["parameters"][0]["name"], "foto")
        self.assertIn("Cache-Control", operacoes["get"]["responses"]["200"]["headers"])
