from flask import g, jsonify
from src.painel.painel_service import PainelService


def get_resumo():
    return jsonify(PainelService.obter_resumo(g.id_usuario)), 200
