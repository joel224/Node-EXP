
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    const token = localStorage.getItem('authToken');
    if (!token) {
      router.push('/login');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/proxy/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('authToken');
          router.push('/login');
        } else {
          const errorData = await res.json();
          throw new Error(errorData.message || 'File upload failed.');
        }
        return;
      }

      const data = await res.json();
      setMessage(data.message || 'File uploaded successfully!');
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred.');
      }
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center p-6 bg-gray-50">
      <div className="w-full max-w-md">
        <header className="mb-6">
          <Link href="/" className="text-blue-600 hover:underline">
            &larr; Back to Projects
          </Link>
          <h1 className="text-3xl font-bold text-gray-800 mt-2">Upload File</h1>
        </header>

        {message && <p className="text-green-500 bg-green-100 border border-green-400 rounded p-3 text-center mb-4">{message}</p>}
        {error && <p className="text-red-500 bg-red-100 border border-red-400 rounded p-3 text-center mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6">
          <div className="mb-4">
            <label htmlFor="file" className="block text-gray-700 text-sm font-bold mb-2">
              Choose File
            </label>
            <input
              type="file"
              id="file"
              onChange={handleFileChange}
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            />
          </div>
          <div className="flex items-center justify-between">
            <button
              type="submit"
              className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
            >
              Upload
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
