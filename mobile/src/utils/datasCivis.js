export function dataParaCalendario(data, hoje = new Date()) {
  if (data) return new Date(`${data}T12:00:00.000Z`);

  // O calendário abre no dia local de hoje quando ainda não existe um vencimento.
  const inicial = new Date('2000-01-01T12:00:00.000Z');
  inicial.setUTCFullYear(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return inicial;
}

export function dataDoCalendario(data) {
  // O seletor nativo também usa UTC, então o dia exibido é o mesmo dia do ISO.
  return data.toISOString().slice(0, 10);
}
