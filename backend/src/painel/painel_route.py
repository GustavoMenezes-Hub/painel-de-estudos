from flask import Blueprint
from . import painel_controller as controller


painel_bp = Blueprint("painel", __name__)

painel_bp.route("/api/painel/resumo", methods=["GET"])(controller.get_resumo)
