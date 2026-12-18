from flask import g, jsonify, request
from werkzeug.exceptions import RequestEntityTooLarge
from src.api_errors import ApiError
from . import usuarios_service as service

def get_all():
    return jsonify(service.list_all(g.id_usuario))

def get_one(id_usuario):
    return jsonify(service.get_one(id_usuario, g.id_usuario))

def me():
    return jsonify(service.get_one(g.id_usuario, g.id_usuario))

def get_foto():
    resposta = jsonify({"url": service.consultar_foto(g.id_usuario)})
    resposta.headers["Cache-Control"] = "no-store"
    return resposta

def put_foto():
    if request.mimetype != "multipart/form-data":
        raise ApiError("Envie a foto como multipart/form-data.", 415)
    request.max_content_length = service.LIMITE_FOTO + 64 * 1024
    request.max_form_parts = 1
    try:
        foto = request.files.get("foto")
    except RequestEntityTooLarge:
        raise ApiError("Envie somente uma foto de até 2 MiB.", 413) from None
    if foto is None:
        raise ApiError("Envie um arquivo no campo 'foto'.")
    service.salvar_foto(g.id_usuario, foto.stream)
    return "", 204

def delete_foto():
    service.excluir_foto(g.id_usuario)
    return "", 204

def create():
    return jsonify(service.cadastrar(request.get_json(silent=True))), 201

def update(id_usuario):
    return jsonify(service.atualizar(id_usuario, g.id_usuario, request.get_json(silent=True)))

def delete(id_usuario):
    service.excluir(id_usuario, g.id_usuario)
    return "", 204
