'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Task {
  id: number;
  text: string;
  completed: boolean;
}

interface Project {
    id: number;
    name: string;
}

interface ProjectFile {
    id: number;
    file_name: string;
    file_path: string;
}

export default function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [newTaskText, setNewTaskText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      router.push('/login');
      return;
    }

    if (!projectId) {
      setLoading(false);
      setError('Project ID is missing.');
      return;
    }

    const fetchProjectData = async () => {
        setLoading(true);
        setError(null);
        try {
          const [projectRes, tasksRes, filesRes] = await Promise.all([
            fetch(`${apiUrl}/projects/${projectId}`, { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch(`${apiUrl}/projects/${projectId}/tasks`, { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch(`${apiUrl}/projects/${projectId}/files`, { headers: { 'Authorization': `Bearer ${token}` } })
          ]);

          if (!projectRes.ok || !tasksRes.ok || !filesRes.ok) {
            if (projectRes.status === 401 || tasksRes.status === 401 || filesRes.status === 401) {
              localStorage.removeItem('authToken');
              router.push('/login');
              return;
            }
            throw new Error(`Failed to load project data.`);
          }

          const projectData = await projectRes.json();
          const tasksData = await tasksRes.json();
          const filesData = await filesRes.json();

          setProject(projectData);
          setTasks(tasksData);
          setFiles(filesData);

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

    if (projectId) {
        fetchProjectData();
    }

  }, [projectId, router, apiUrl]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const token = localStorage.getItem('authToken');
    if (!token || !newTaskText.trim()) {
      setError('Task text cannot be empty.');
      return;
    }
    try {
      const taskResponse = await fetch(`${apiUrl}/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ text: newTaskText }),
      });
      if (!taskResponse.ok) throw new Error('Failed to create task');
      const newTask = await taskResponse.json();
      setTasks(prevTasks => [...prevTasks, newTask]);
      setNewTaskText('');

      // Record analytics event
      await fetch(`${apiUrl}/projects/${projectId}/analytics`, {
          method: 'POST',
          headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ data: { event: 'task_created', taskId: newTask.id } }),
      });

    } catch (err) {
        if (err instanceof Error) setError(err.message)
        else setError('An unknown error occurred')
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
          setSelectedFile(e.target.files[0]);
      }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
      e.preventDefault();
      setFileError(null);
      const token = localStorage.getItem('authToken');

      if (!selectedFile) {
          setFileError('Please select a file to upload.');
          return;
      }

      const formData = new FormData();
      formData.append('file', selectedFile);

      try {
          const response = await fetch(`${apiUrl}/projects/${projectId}/upload`, {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${token}` },
              body: formData,
          });

          if (!response.ok) {
              const errorData = await response.json();
              throw new Error(errorData.message || 'Failed to upload file.');
          }
          // Refetch files to update the list
          const filesRes = await fetch(`${apiUrl}/projects/${projectId}/files`, { headers: { 'Authorization': `Bearer ${token}` } });
          const filesData = await filesRes.json();
          setFiles(filesData);

      } catch (err) {
          if (err instanceof Error) setFileError(err.message)
          else setFileError('An unknown error occurred during upload.')
      }
  };

  if (loading) {
    return <p className="text-center mt-10">Loading project...</p>;
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-6 bg-gray-50">
        <div className="w-full max-w-4xl">
            <header className="mb-6">
                <Link href="/" className="text-blue-600 hover:underline">
                &larr; Back to Projects
                </Link>
                 <Link href={`/${projectId}/analytics`} className="text-blue-600 hover:underline ml-4">
                    View Analytics
                </Link>
                {project && <h1 className="text-3xl font-bold text-gray-800 mt-2">{project.name}</h1>}
                {!project && !loading && <h1 className="text-3xl font-bold text-red-500 mt-2">Project Not Found</h1>}
            </header>

            {error && <p className="text-red-500 bg-red-100 border border-red-400 rounded p-3 text-center mb-4">{error}</p>}

            <div className="grid md:grid-cols-2 gap-6">
                <div>
                    <div className="bg-white shadow-md rounded-lg p-6 mb-6">
                        <form onSubmit={handleCreateTask} className="flex items-center space-x-4">
                            <input
                            type="text"
                            value={newTaskText}
                            onChange={(e) => setNewTaskText(e.target.value)}
                            placeholder="Enter new task..."
                            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 focus:outline-none focus:shadow-outline"
                            />
                            <button type="submit" className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline whitespace-nowrap">Add Task</button>
                        </form>
                    </div>
                    <div className="bg-white shadow-md rounded-lg">
                        <ul className="divide-y divide-gray-200">
                            {tasks.length > 0 ? (
                            tasks.map((task) => (
                                <li key={task.id} className="p-4 flex items-center">
                                <p className={`flex-grow ${task.completed ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                                    {task.text}
                                </p>
                                </li>
                            ))
                            ) : (
                            <li className="p-4 text-center text-gray-500">No tasks yet.</li>
                            )}
                        </ul>
                    </div>
                </div>
                <div>
                    <div className="bg-white shadow-md rounded-lg p-6 mb-6">
                        <h2 className="text-xl font-bold mb-4">Upload Files</h2>
                        {fileError && <p className="text-red-500 bg-red-100 p-3 rounded mb-4">{fileError}</p>}
                        <form onSubmit={handleFileUpload} className="flex items-center space-x-4">
                            <input type="file" onChange={handleFileChange} className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700" />
                            <button type="submit" className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline whitespace-nowrap">Upload</button>
                        </form>
                    </div>
                     <div className="bg-white shadow-md rounded-lg">
                        <h2 className="text-xl font-bold p-4 border-b">Project Files</h2>
                        <ul className="divide-y divide-gray-200">
                            {files.length > 0 ? (
                                files.map((file) => (
                                    <li key={file.id} className="p-4">
                                        <a href={`${apiUrl}${file.file_path}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                            {file.file_name}
                                        </a>
                                    </li>
                                ))
                            ) : (
                                <li className="p-4 text-center text-gray-500">No files uploaded yet.</li>
                            )}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    </main>
  );
}
