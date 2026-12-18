import os
import sqlite3
import unittest
from contextlib import closing
from unittest.mock import patch

from psycopg2 import OperationalError


ROTA = "/api/painel/resumo"
REPOSITORIO = "src.painel.painel_repository.db_cursor"
VERSAO_TOKEN = "src.usuarios.usuarios_repository.versao_token"


class PainelResumo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch("dotenv.load_dotenv"), patch.dict(os.environ, SECRET_KEY="chave-local-de-teste"):
            from src.app import app

        cls.app = app

    def setUp(self):
        self.client = self.app.test_client()
        conectar = self.enterContext(patch("psycopg2.connect"))
        conectar.side_effect = AssertionError("O teste não deve se conectar ao PostgreSQL")
        self.versao_token = self.enterContext(patch(VERSAO_TOKEN, return_value=1))
        self.db_cursor = self.enterContext(patch(REPOSITORIO))
        self.cursor = self.db_cursor.return_value.__enter__.return_value

    def consultar_resumo(self, id_usuario):
        from src.auth.security import gerar_token

        with self.app.app_context():
            token = gerar_token(id_usuario, 1)
        return self.client.get(ROTA, headers={"Authorization": "Bearer " + token})

    def testar_indicadores_e_isolamento_com_dados_em_memoria(self):
        # A consulta usa apenas construções SQL comuns aos dois bancos.
        # O adaptador troca o marcador de parâmetros do psycopg2 pelo do SQLite.
        with closing(sqlite3.connect(":memory:")) as banco:
            banco.row_factory = sqlite3.Row
            banco.executescript("""
                CREATE TABLE materias (id_materias INTEGER PRIMARY KEY, id_usuarios INTEGER);
                CREATE TABLE pomodoro (id_materias INTEGER, duracao_foco_min INTEGER, concluida BOOLEAN);
                CREATE TABLE entregas (id_materias INTEGER, situacao TEXT);

                INSERT INTO materias VALUES (1, 10), (2, 10), (3, 20);
                INSERT INTO pomodoro VALUES
                    (1, 25, TRUE), (1, 30, TRUE), (1, 90, FALSE), (2, 15, TRUE), (3, 80, TRUE);
                INSERT INTO entregas VALUES
                    (1, 'pendente'), (1, 'pendente'), (1, 'realizado'), (2, 'pendente'), (3, 'pendente');
            """)
            with closing(banco.cursor()) as cursor:
                self.cursor.execute.side_effect = lambda consulta, parametros: cursor.execute(
                    consulta.replace("%s", "?"), parametros
                )
                self.cursor.fetchone.side_effect = cursor.fetchone

                casos = (
                    (10, {"total_minutos_foco": 70, "sessoes_concluidas": 3, "entregas_pendentes": 3}),
                    (20, {"total_minutos_foco": 80, "sessoes_concluidas": 1, "entregas_pendentes": 1}),
                    (30, {"total_minutos_foco": 0, "sessoes_concluidas": 0, "entregas_pendentes": 0}),
                )
                for id_usuario, esperado in casos:
                    with self.subTest(id_usuario=id_usuario):
                        self.cursor.reset_mock()
                        resposta = self.consultar_resumo(id_usuario)
                        self.assertEqual(resposta.status_code, 200)
                        self.assertEqual(resposta.mimetype, "application/json")
                        dados = resposta.get_json()
                        self.assertEqual(dados, esperado)
                        for valor in dados.values():
                            self.assertIs(type(valor), int)
                        self.cursor.execute.assert_called_once()
                        self.assertEqual(self.cursor.execute.call_args.args[1], (id_usuario, id_usuario))

    def testar_autenticacao_obrigatoria(self):
        resposta = self.client.get(ROTA)
        self.assertEqual(resposta.status_code, 401)
        self.assertEqual(resposta.get_json(), {"erro": "Token Bearer obrigatório"})
        self.versao_token.assert_not_called()
        self.db_cursor.assert_not_called()

    def testar_indisponibilidade_do_banco(self):
        self.cursor.execute.side_effect = OperationalError("Falha simulada")
        resposta = self.consultar_resumo(10)
        self.assertEqual(resposta.status_code, 503)
        self.assertEqual(resposta.get_json(), {"erro": "Banco de dados temporariamente indisponível"})

    def testar_contrato_swagger(self):
        resposta = self.client.get("/apispec_1.json")
        self.assertEqual(resposta.status_code, 200)
        contrato = resposta.get_json()
        operacao = contrato["paths"][ROTA]["get"]
        self.assertEqual(operacao["security"], [{"Bearer": []}])
        self.assertEqual(operacao["responses"]["200"]["schema"], {"$ref": "#/definitions/ResumoPainel"})
        for status in ("401", "500", "503"):
            self.assertEqual(operacao["responses"][status]["schema"], {"$ref": "#/definitions/Erro"})

        campos = {"total_minutos_foco", "sessoes_concluidas", "entregas_pendentes"}
        schema = contrato["definitions"]["ResumoPainel"]
        self.assertEqual(set(schema["required"]), campos)
        self.assertEqual(set(schema["properties"]), campos)
        for propriedade in schema["properties"].values():
            self.assertEqual(propriedade["type"], "integer")
            self.assertEqual(propriedade["minimum"], 0)
