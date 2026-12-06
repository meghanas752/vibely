import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-rose-50 px-4 text-center">
      <p className="text-5xl">🧭</p>
      <h1 className="mt-2 text-2xl font-bold text-gray-800">Page not found</h1>
      <p className="mt-1 text-gray-600">This page doesn't exist, but your next match might.</p>
      <Link to="/" className="mt-4 rounded-full bg-rose-600 px-6 py-2 font-semibold text-white">Go home</Link>
    </div>
  )
}