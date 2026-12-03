import { Navigate, Route, Routes } from 'react-router-dom';
import { EntregasSection } from './components/EntregasSection';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { MateriaDetalhePage } from './pages/MateriaDetalhePage';
import { MateriasPage } from './pages/MateriasPage';
import { PainelPage } from './pages/PainelPage';
import { AnotacoesPage } from './pages/AnotacoesPage';
import { PomodoroDetalhePage, PomodoroPage } from './pages/PomodoroPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { WelcomePage } from './pages/WelcomePage';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { PreferenciasProvider } from './contexts/PreferenciasContext';
import { useAuth } from './contexts/AuthContext';
import { SegurancaPage } from './pages/SegurancaPage';

import { IdentidadesProvider } from './components/IdentidadeMateria';

function AreaDaConta() {
  const { user } = useAuth();
  return <PreferenciasProvider key={user.id_usuarios} id={user.id_usuarios}><IdentidadesProvider usuario={user.id_usuarios}><AppLayout /></IdentidadesProvider></PreferenciasProvider>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AreaDaConta />}>
          <Route path="/painel" element={<PainelPage />} />
          <Route path="/materias" element={<MateriasPage />} />
          <Route path="/materias/:idMateria" element={<MateriaDetalhePage />} />
          <Route path="/entregas" element={<EntregasSection />} />

          <Route path="/anotacoes" element={<AnotacoesPage />} />
          <Route path="/pomodoro" element={<PomodoroPage />} />
          <Route path="/pomodoro/:idPomodoro" element={<PomodoroDetalhePage />} />

          <Route path="/seguranca" element={<SegurancaPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
