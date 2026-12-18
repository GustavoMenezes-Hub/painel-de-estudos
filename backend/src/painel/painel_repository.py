from src.db_helpers import db_cursor


class PainelRepository:
    @staticmethod
    def resumir(id_usuario):
        with db_cursor() as cursor:
            cursor.execute(
                """
                SELECT foco.total_minutos_foco, foco.sessoes_concluidas,
                       entregas.entregas_pendentes
                FROM (
                    SELECT COALESCE(SUM(p.duracao_foco_min), 0) AS total_minutos_foco,
                           COUNT(*) AS sessoes_concluidas
                    FROM pomodoro p
                    JOIN materias m ON m.id_materias = p.id_materias
                    WHERE m.id_usuarios = %s AND p.concluida = TRUE
                ) AS foco
                CROSS JOIN (
                    SELECT COUNT(*) AS entregas_pendentes
                    FROM entregas e
                    JOIN materias m ON m.id_materias = e.id_materias
                    WHERE m.id_usuarios = %s AND e.situacao = 'pendente'
                ) AS entregas
                """,
                (id_usuario, id_usuario),
            )
            return dict(cursor.fetchone())
