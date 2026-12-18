from src.painel.painel_repository import PainelRepository


class PainelService:
    @staticmethod
    def obter_resumo(id_usuario):
        return PainelRepository.resumir(id_usuario)
