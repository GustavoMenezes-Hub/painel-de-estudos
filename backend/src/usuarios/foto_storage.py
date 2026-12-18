import json
import os
from contextlib import closing
from http.client import HTTPException, HTTPSConnection
from urllib.parse import quote, urlsplit

from src.api_errors import ApiError

_ERRO_STORAGE = "Armazenamento de fotos temporariamente indisponível."


def _ler_json(dados):
    try:
        resposta = json.loads(dados)
    except ValueError:
        return {}
    return resposta if isinstance(resposta, dict) else {}


def _requisitar(metodo, recurso, *, corpo=None, cabecalhos=None, aceitar_ausencia=False):
    chave = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if not chave.startswith("sb_secret_"):
        raise ApiError(_ERRO_STORAGE, 503)

    bucket = quote(os.environ.get("SUPABASE_AVATAR_BUCKET", "fotos-perfil"), safe="")
    try:
        origem = urlsplit(os.environ.get("SUPABASE_URL", "").strip())
        if (origem.scheme != "https" or not origem.hostname or origem.username is not None
                or origem.path not in ("", "/") or origem.query or origem.fragment or not bucket):
            raise ApiError(_ERRO_STORAGE, 503)

        rota = f"/storage/v1/{recurso.format(bucket=bucket)}"
        with closing(HTTPSConnection(origem.hostname, origem.port, timeout=5)) as conexao:
            conexao.request(metodo, rota, body=corpo, headers={"apikey": chave, **(cabecalhos or {})})
            with conexao.getresponse() as resposta:
                status = resposta.status
                dados = resposta.read(64 * 1024)
    except (OSError, HTTPException, ValueError):
        raise ApiError(_ERRO_STORAGE, 503) from None

    if 200 <= status < 300:
        return f"https://{origem.netloc}/storage/v1", dados

    if aceitar_ausencia and status in (400, 404):
        erro = _ler_json(dados)
        if erro.get("code") == "NoSuchKey" or (
            "code" not in erro and erro.get("error") == "not_found" and erro.get("message") == "Object not found"
        ):
            # A busca por objeto pode retornar NoSuchKey mesmo quando o bucket não existe.
            _verificar_bucket_privado()
            return None, None

    raise ApiError(_ERRO_STORAGE, 503)


def _verificar_bucket_privado():
    _, dados = _requisitar("GET", "bucket/{bucket}")
    if _ler_json(dados).get("public") is not False:
        raise ApiError(_ERRO_STORAGE, 503)


def gravar(caminho, jpeg):
    _verificar_bucket_privado()
    _requisitar("POST", "object/{bucket}/" + caminho, corpo=jpeg, cabecalhos={
        "Content-Type": "image/jpeg", "x-upsert": "true", "Cache-Control": "max-age=0",
    })


def assinar(caminho):
    origem, dados = _requisitar("POST", "object/sign/{bucket}/" + caminho,
                               corpo=b'{"expiresIn":300}', cabecalhos={"Content-Type": "application/json"},
                               aceitar_ausencia=True)
    if dados is None:
        return None
    url = _ler_json(dados).get("signedURL")
    if not isinstance(url, str) or not url.startswith("/object/sign/") or not url.partition("?token=")[2]:
        raise ApiError(_ERRO_STORAGE, 503)
    return origem + url


def remover(caminho):
    _requisitar("DELETE", "object/{bucket}/" + caminho, aceitar_ausencia=True)
