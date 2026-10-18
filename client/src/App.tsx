import { NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'
import DetailsPage from './pages/DetailsPage'
import './App.css'

export default function App() {
  return (
    <>
      <nav className="nav">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/details">Details</NavLink>
      </nav>
      <main className="container">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/details" element={<DetailsPage />} />
        </Routes>
      </main>
    </>
  )
}
