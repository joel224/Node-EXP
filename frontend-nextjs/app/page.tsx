'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Project {
  id: number;
  name: string;
}

export default function HomePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const fetchProjects = useCallback(async (token: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/projects`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem('authToken');
          router.push('/login');
        }
        throw new Error(`Failed to fetch projects (Status: ${response.status})`);
      }

      const data: Project[] = await response.json();
      setProjects(data);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred');
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      router.push('/login');
      return;
    }
    fetchProjects(token);
  }, [router, fetchProjects]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const token = localStorage.getItem('authToken');
    if (!token || !newProjectName.trim()) {
        setError('Project name cannot be empty.');
        return;
    }

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newProjectName }),
      });

      if (!response.ok) {
        throw new Error('Failed to create project');
      }

      setNewProjectName('');
      fetchProjects(token);
    } catch (err) {
        if (err instanceof Error) {
            setError(err.message);
          } else {
            setError('An unknown error occurred while creating the project.');
          }
    }
  };
  
  const handleLogout = () => {
    localStorage.removeItem('authToken');
    router.push('/login');
  };

  if (loading) {
    return <p className="text-center mt-10">Loading projects...</p>;
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-6 bg-gray-50">
      <div className="w-full max-w-4xl">
        <header className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold text-gray-800">Your Projects</h1>
            <button 
                onClick={handleLogout}
                className="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
            >
                Logout
            </button>
        </header>
        
        {error && <p className="text-red-500 text-center mb-4">{error}</p>}

        <div className="bg-white shadow-md rounded-lg p-6 mb-6">
          <form onSubmit={handleCreateProject} className="flex items-center space-x-4">
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="Enter new project name"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            />
            <button
              type="submit"
              className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline whitespace-nowrap"
            >
              Create Project
            </button>
          </form>
        </div>

        <div className="bg-white shadow-md rounded-lg">
          <ul className="divide-y divide-gray-200">
            {projects.length > 0 ? (
              projects.map((project) => (
                <li key={project.id} className="p-4 hover:bg-gray-50">
                  <Link href={`/${project.id}`} className="text-lg text-blue-600 hover:underline">
                    {project.name}
                  </Link>
                </li>
              ))
            ) : (
              <li className="p-4 text-center text-gray-500">No projects found. Create one above to get started!</li>
            )}
          </ul>
        </div>
      </div>
    </main>
  );
}
