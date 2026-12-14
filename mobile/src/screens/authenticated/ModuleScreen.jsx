import { Body, Card, Heading, Screen } from '../../components/ui.jsx';

const modules = {
  Organizacao: { title: 'Organização', description: 'O Integrante 2 implementará matérias e entregas nesta área.' },
  Estudo: { title: 'Estudo', description: 'O Integrante 3 implementará anotações, revisão e Pomodoro nesta área.' },
};

export function ModuleScreen({ route }) {
  const { title, description } = modules[route.name];
  const { idMateria, idAnotacao } = route.params ?? {};
  return (
    <Screen>
      <Card>
        <Heading>{title}</Heading>
        <Body>{description}</Body>
        {idMateria != null && <Body>Matéria selecionada: #{idMateria}</Body>}
        {idAnotacao != null && <Body>Anotação selecionada: #{idAnotacao}</Body>}
      </Card>
    </Screen>
  );
}