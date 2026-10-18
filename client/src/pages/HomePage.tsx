import { Link } from 'react-router-dom'

export default function HomePage() {
  return (
    <section>
      <h1>Home</h1>
      <p>Base web app: React client, ASP.NET Core server, SQLite database.</p>
      <Link to="/details">Go to Details</Link>
    </section>
  )
}
