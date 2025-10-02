'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<{ total_entries: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      router.push('/login');
      return;
    }

    const fetchAnalytics = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/proxy/analytics', {
          headers: { 'Authorization': `Bearer ${token}` },
        });

        if (!res.ok) {
          if (res.status === 401) {
            localStorage.removeItem('authToken');
            router.push('/login');
            return;
          }
          throw new Error('Failed to load analytics data.');
        }

        const data = await res.json();
        setAnalytics(data);
      } catch (err) {
        if (err instanceof Error) {
            setError(err.message);
        } else {
            setError('An unknown error occurred');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center p-6 bg-gray-50">
      <div className="w-full max-w-4xl">
        <header className="mb-6">
          <Link href="/" className="text-blue-600 hover:underline">
            &larr; Back to Projects
          </Link>
          <h1 className="text-3xl font-bold text-gray-800 mt-2">Analytics</h1>
        </header>

        {error && <p className="text-red-500 bg-red-100 border border-red-400 rounded p-3 text-center mb-4">{error}</p>}

        {loading ? (
          <p className="text-center mt-10">Loading analytics...</p>
        ) : (
          <div className="bg-white shadow-md rounded-lg p-6">
            {analytics ? (
              <p className="text-lg text-gray-800">Total analytics entries: <span className="font-bold">{analytics.total_entries}</span></p>
            ) : (
              <p className="text-center text-gray-500">No analytics data found.</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
