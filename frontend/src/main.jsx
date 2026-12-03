import { StrictMode } from 'react';import { createRoot } from 'react-dom/client';import { createBrowserRouter, RouterProvider } from 'react-router-dom';import App from './App';import { AuthProvider } from './contexts/AuthContext';import './styles/global.css';
import './styles/conta.css';
import './styles/tema.css';
// O roteador coordena também a saída do editor durante uma gravação pendente.
const router = createBrowserRouter([{ path: '*', element: <AuthProvider><App /></AuthProvider> }]);
createRoot(document.getElementById('root')).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
