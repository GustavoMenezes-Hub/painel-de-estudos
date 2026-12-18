from io import BytesIO

from PIL import Image, ImageOps
from werkzeug.security import generate_password_hash
from src.api_errors import ApiError
from src.validacao import MAX_CARACTERES_SENHA, validar_texto_postgres
from . import foto_storage
from . import usuarios_repository as repository

LIMITE_FOTO = 2 * 1024 * 1024
FORMATOS_FOTO = ("JPEG", "PNG", "WEBP")

def _texto(dados, campo, maximo=100):
    valor = dados.get(campo)
    if not isinstance(valor, str) or not valor.strip():
        raise ApiError(f"{campo} deve ser um texto não vazio")
    validar_texto_postgres(valor, campo)
    valor = valor.strip()
    if len(valor) > maximo:
        raise ApiError(f"{campo} não pode ultrapassar {maximo} caracteres")
    return valor

def _senha(dados):
    senha = dados.get("senha")
    if not isinstance(senha, str) or len(senha) < 8:
        raise ApiError("senha deve ter pelo menos 8 caracteres")
    validar_texto_postgres(senha, "senha", maximo=MAX_CARACTERES_SENHA)
    return senha

def _email(dados):
    email = _texto(dados, "email").lower()
    local, separador, dominio = email.partition("@")
    if (not separador or not local or "@" in dominio or "." not in dominio
            or not all(dominio.split(".")) or any(c.isspace() for c in email)
            or len(email) > 100):
        raise ApiError("email inválido")
    return email

def list_all(id_usuario):
    return repository.find_all(id_usuario)

def get_one(id_usuario, id_logado):
    if id_usuario != id_logado:
        raise ApiError("Você só pode consultar seus próprios dados", 403)
    usuario = repository.find_by_id(id_usuario)
    if usuario is None:
        raise ApiError("Usuário não encontrado", 404)
    return usuario

def cadastrar(dados):
    if not isinstance(dados, dict):
        raise ApiError("Envie um objeto JSON")
    nome = _texto(dados, "nome")
    email = _email(dados)
    senha = _senha(dados)
    if repository.find_by_email(email):
        raise ApiError("Email já cadastrado", 409)
    return repository.create(nome, email, generate_password_hash(senha))

def atualizar(id_usuario, id_logado, dados):
    get_one(id_usuario, id_logado)
    if not isinstance(dados, dict):
        raise ApiError("Envie um objeto JSON")
    campos = {}
    if "nome" in dados:
        campos["nome"] = _texto(dados, "nome")
    if "email" in dados:
        novo_email = _email(dados)
        existente = repository.find_by_email(novo_email)
        if existente and existente["id_usuarios"] != id_usuario:
            raise ApiError("Email já cadastrado", 409)
        campos["email"] = novo_email
    if "senha" in dados:
        campos["senha_hash"] = generate_password_hash(_senha(dados))
    if not campos:
        raise ApiError("Informe nome, email ou senha para atualizar")
    usuario_atualizado = repository.update(id_usuario, campos)
    if usuario_atualizado is None:
        raise ApiError("Usuário não encontrado", 404)
    return usuario_atualizado

def excluir(id_usuario, id_logado):
    get_one(id_usuario, id_logado)
    if not repository.delete(id_usuario):
        raise ApiError("Usuário não encontrado", 404)

def _caminho_foto(id_usuario):
    return f"usuarios/{id_usuario}/avatar.jpg"

def consultar_foto(id_usuario):
    return foto_storage.assinar(_caminho_foto(id_usuario))

def salvar_foto(id_usuario, arquivo):
    dados = arquivo.read(LIMITE_FOTO + 1)
    if len(dados) > LIMITE_FOTO:
        raise ApiError("A foto deve ter até 2 MiB.", 413)

    try:
        with Image.open(BytesIO(dados), formats=FORMATOS_FOTO) as imagem:
            largura, altura = imagem.size
            if max(largura, altura) > 8192 or largura * altura > 20_000_000:
                raise ApiError("A foto excede o limite de dimensões.")
            if getattr(imagem, "is_animated", False):
                raise ApiError("Escolha uma imagem estática.")
            imagem.verify()

        with Image.open(BytesIO(dados), formats=FORMATOS_FOTO) as imagem:
            ImageOps.exif_transpose(imagem, in_place=True)
            imagem.thumbnail((512, 512))
            rgba = imagem.convert("RGBA")
            jpeg = Image.new("RGB", rgba.size, "white")
            jpeg.paste(rgba, mask=rgba.getchannel("A"))
            saida = BytesIO()
            jpeg.save(saida, format="JPEG", quality=85)
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise ApiError("Escolha uma imagem PNG, JPEG ou WebP válida.") from None

    foto_storage.gravar(_caminho_foto(id_usuario), saida.getvalue())

def excluir_foto(id_usuario):
    foto_storage.remover(_caminho_foto(id_usuario))
