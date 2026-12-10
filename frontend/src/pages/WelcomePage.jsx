import { Link } from 'react-router-dom';
import { Brand } from '../components/Brand';

export function WelcomePage() {
  return (
    <main className="welcome-slide" aria-label="Página inicial do Painel de Estudos">
      <div className="welcome-slide__canvas">
        <div className="welcome-slide__content">
          <Brand light />
          <h1>Uma plataforma que vai alavancar os seus estudos.</h1>
          <div className="welcome-slide__actions">
            <Link className="btn primary" to="/entrar" aria-label="Entrar no Painel de Estudos">Entrar</Link>
            <Link className="welcome-slide__register" to="/cadastro" aria-label="Cadastrar-se no Painel de Estudos">Cadastre-se</Link>
          </div>
        </div>
        <img className="welcome-slide__photo" src="/images/pexels-mikhail-nilov-9159047.jpg"
          width="5666" height="3778" alt="Estudantes usando computadores na biblioteca" />
      </div>
    </main>
  );
}
