import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import SettingsApp from './SettingsApp'
import './styles.css'

const settings = new URLSearchParams(location.search).get('view') === 'settings'
if (settings) document.documentElement.classList.add('settings-view')

createRoot(document.getElementById('root')!).render(<StrictMode>{settings ? <SettingsApp /> : <App />}</StrictMode>)
