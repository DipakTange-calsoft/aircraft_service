import { useEffect, useMemo, useState } from 'react'

const apiUrl = import.meta.env.VITE_API_URL || '/api'

function PlaneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21.5 15.5v-2l-8-5V3.7A1.7 1.7 0 0 0 11.8 2a1.7 1.7 0 0 0-1.7 1.7v4.8l-8 5v2l8-2.5v5l-2.5 1.5v1.5l4.2-1 4.2 1V19l-2.5-1.5v-5l7.999 3z" />
    </svg>
  )
}

function StatusBadge({ status }) {
  return (
    <span className={`status status-${status}`}>
      <span className="status-dot" />
      {status}
    </span>
  )
}

export default function App() {
  const [aircraft, setAircraft] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    registration: '',
    model: '',
    airline: '',
    status: 'active',
  })

  async function loadAircraft() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${apiUrl}/aircraft`)
      if (!response.ok) throw new Error('Could not load the fleet')
      setAircraft(await response.json())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAircraft()
  }, [])

  const counts = useMemo(() => ({
    total: aircraft.length,
    active: aircraft.filter((item) => item.status === 'active').length,
    maintenance: aircraft.filter((item) => item.status === 'maintenance').length,
    grounded: aircraft.filter((item) => item.status === 'grounded').length,
  }), [aircraft])

  const filteredAircraft = useMemo(() => {
    const term = search.trim().toLowerCase()
    return aircraft.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter
      const matchesSearch = !term || [item.registration, item.model, item.airline]
        .some((value) => value?.toLowerCase().includes(term))
      return matchesStatus && matchesSearch
    })
  }, [aircraft, search, statusFilter])

  async function addAircraft(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch(`${apiUrl}/aircraft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not add aircraft')
      setAircraft((current) => [...current, data].sort((a, b) =>
        a.registration.localeCompare(b.registration)))
      setForm({ registration: '', model: '', airline: '', status: 'active' })
      setShowForm(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="SkyOps home">
          <span className="brand-mark"><PlaneIcon /></span>
          <span>Sky<span>Ops</span></span>
        </a>
        <nav aria-label="Main navigation">
          <a className="nav-link active" href="/">Fleet</a>
          <a className="nav-link" href="#health" onClick={(event) => event.preventDefault()}>
            Operations
          </a>
        </nav>
        <button className="avatar" type="button" aria-label="User profile">JD</button>
      </header>

      <section className="content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">Fleet management</p>
            <h1>Aircraft Overview</h1>
          </div>
          <button className="primary-button" type="button" onClick={() => setShowForm(true)}>
            <span aria-hidden="true">+</span> Add Aircraft
          </button>
        </div>

        <div className="stats-grid">
          <article className="stat-card">
            <div className="stat-icon blue"><PlaneIcon /></div>
            <div><p>Total Aircraft</p><strong>{counts.total}</strong></div>
          </article>
          <article className="stat-card">
            <div className="stat-icon green"><span className="check-icon">✓</span></div>
            <div><p>Active</p><strong>{counts.active}</strong></div>
          </article>
          <article className="stat-card">
            <div className="stat-icon amber"><span>◆</span></div>
            <div><p>Maintenance</p><strong>{counts.maintenance}</strong></div>
          </article>
          <article className="stat-card">
            <div className="stat-icon red"><span>!</span></div>
            <div><p>Grounded</p><strong>{counts.grounded}</strong></div>
          </article>
        </div>

        {error && <div className="alert" role="alert">{error}</div>}

        {showForm && (
          <form className="add-panel" onSubmit={addAircraft}>
            <div className="panel-heading">
              <h2>Add new aircraft</h2>
              <button className="close-button" type="button" onClick={() => setShowForm(false)}
                aria-label="Close form">×</button>
            </div>
            <div className="form-grid">
              <label>Registration
                <input required value={form.registration} placeholder="VT-NEW"
                  onChange={(event) => setForm({ ...form, registration: event.target.value.toUpperCase() })} />
              </label>
              <label>Model
                <input required value={form.model} placeholder="A320neo"
                  onChange={(event) => setForm({ ...form, model: event.target.value })} />
              </label>
              <label>Airline
                <input value={form.airline} placeholder="Demo Air"
                  onChange={(event) => setForm({ ...form, airline: event.target.value })} />
              </label>
              <label>Status
                <select value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  <option value="active">Active</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="grounded">Grounded</option>
                </select>
              </label>
            </div>
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="primary-button" type="submit" disabled={submitting}>
                {submitting ? 'Adding...' : 'Add Aircraft'}
              </button>
            </div>
          </form>
        )}

        <section className="fleet-card">
          <div className="table-toolbar">
            <div>
              <h2>Fleet Directory</h2>
              <p>{filteredAircraft.length} aircraft displayed</p>
            </div>
            <div className="filters">
              <label className="search-box">
                <span aria-hidden="true">⌕</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search fleet..." aria-label="Search fleet" />
              </label>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="grounded">Grounded</option>
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Registration</th>
                  <th>Aircraft</th>
                  <th>Airline</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="4" className="empty-state">Loading fleet...</td></tr>
                ) : filteredAircraft.length === 0 ? (
                  <tr><td colSpan="4" className="empty-state">No aircraft match your filters.</td></tr>
                ) : filteredAircraft.map((item) => (
                  <tr key={item.registration}>
                    <td><strong className="registration">{item.registration}</strong></td>
                    <td>
                      <div className="aircraft-name">
                        <span className="plane-mini"><PlaneIcon /></span>
                        {item.model}
                      </div>
                    </td>
                    <td>{item.airline || '—'}</td>
                    <td><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </main>
  )
}
