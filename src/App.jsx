import TerminalPOS from './components/terminal/TerminalPOS'
import './App.css'

function App() {
  return (
    <div className="app-main">
      <TerminalPOS />

      <footer className="dev-notes glass">
        <h3>Instrucciones de Desarrollo</h3>
        <ul>
          <li>Asegúrate de tener un backend corriendo en <code>localhost:4242</code>.</li>
          <li>El backend debe exponer <code>POST /api/terminal/connection_token</code>.</li>
          <li>El backend debe exponer <code>POST /api/payments/create_intent</code>.</li>
          <li>Usa las llaves de prueba (sk_test_...) en tu servidor.</li>
        </ul>
      </footer>
    </div>
  )
}

export default App
