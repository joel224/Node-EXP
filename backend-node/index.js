const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const compression = require('compression');
const helmet = require('helmet');

const dbConfig = {
  client: 'better-sqlite3',
  connection: {
    filename: path.resolve(__dirname, 'dev.sqlite3')
  },
  useNullAsDefault: true,
  migrations: {
    directory: path.resolve(__dirname, 'migrations')
  }
};

const knex = require('knex')(dbConfig);
// Use a different directory for temporary uploads to prevent conflicts
const tempUploadDir = 'temp_uploads/';
if (!fs.existsSync(tempUploadDir)) {
    fs.mkdirSync(tempUploadDir);
}
const upload = multer({ dest: tempUploadDir });


const app = express();

const corsOptions = {
    origin: 'http://localhost:3000', // Your Next.js app's origin
    optionsSuccessStatus: 200
};

app.use(helmet());
app.use(compression());
app.use(cors(corsOptions));
app.use(express.json());
const port = process.env.PORT || 8000;

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (token == null) return res.sendStatus(401);

  jwt.verify(token, 'your_jwt_secret', (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// Helper to convert DB task to API task
const toApiTask = (dbTask) => ({
    id: dbTask.id,
    text: dbTask.description,
    completed: dbTask.completed,
    project_id: dbTask.project_id
});

app.get('/', (req, res) => {
  res.send('Welcome to the Task Management API!');
});

app.post('/register', async (req, res) => {
  console.log('[/register] route hit. Body:', req.body);
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).send({ message: 'Username and password are required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const [id] = await knex('users').insert({ username, password: hashedPassword }).returning('id');
    res.status(201).send({ id, username, message: 'User registered successfully' });
  } catch (error) {
    console.error('Error in /register route:', error);
    if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE constraint failed: users.username')) {
      return res.status(409).send({ message: 'Username already exists' });
    }
    res.status(500).send({ message: 'Error registering user', error: error.message });
  }
});

app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).send({ message: 'Username and password are required' });
  }

  const user = await knex('users').where({ username }).first();
  if (!user) {
    return res.status(401).send({ message: 'Invalid credentials' });
  }
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return res.status(401).send({ message: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, username: user.username }, 'your_jwt_secret', { expiresIn: '1h' });
  res.send({ token });
});

app.post('/projects', authenticateToken, async (req, res) => {
    const { name } = req.body;
    if (!name || !name.trim()) {
        return res.status(400).send({ message: 'Project name is required' });
    }
    try {
        const [project] = await knex('projects').insert({ name, user_id: req.user.id }).returning(['id', 'name']);
        res.status(201).send(project);
    } catch (error) {
        console.error('Error creating project:', error);
        res.status(500).send({ message: 'Error creating project', error: error.message });
    }
});

app.get('/projects', authenticateToken, async (req, res) => {
    try {
        const projects = await knex('projects').where({ user_id: req.user.id });
        res.send(projects);
    } catch (error) {
        console.error('Error fetching projects:', error);
        res.status(500).send({ message: 'Error fetching projects', error: error.message });
    }
});

app.get('/projects/:id', authenticateToken, async (req, res) => {
    const projectId = parseInt(req.params.id, 10);
    if (isNaN(projectId)) {
        return res.status(400).send({ message: 'Invalid project ID' });
    }
    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (project) {
            res.send(project);
        } else {
            res.status(404).send({ message: 'Project not found or you do not have permission to view it' });
        }
    } catch (error) {
        console.error(`Error fetching project ${projectId}:`, error);
        res.status(500).send({ message: 'Error fetching project', error: error.message });
    }
});

app.post('/projects/:projectId/tasks', authenticateToken, async (req, res) => {
    const { text } = req.body;
    const projectId = parseInt(req.params.projectId, 10);

    if (!text || !text.trim()) {
        return res.status(400).send({ message: 'Task text is required' });
    }
    if (isNaN(projectId)) {
        return res.status(400).send({ message: 'Invalid project ID' });
    }

    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            return res.status(404).send({ message: 'Project not found or you do not have permission' });
        }
        
        const [dbTask] = await knex('tasks').insert({ description: text, project_id: projectId, completed: false }).returning('*');
        res.status(201).send(toApiTask(dbTask));
    } catch (error) {
        console.error('Error creating task:', error);
        res.status(500).send({ message: 'Error creating task', error: error.message });
    }
});

app.get('/projects/:projectId/tasks', authenticateToken, async (req, res) => {
    const projectId = parseInt(req.params.projectId, 10);
    if (isNaN(projectId)) {
        return res.status(400).send({ message: 'Invalid project ID' });
    }
    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            return res.status(404).send({ message: 'Project not found or you do not have permission' });
        }
        const dbTasks = await knex('tasks').where({ project_id: projectId });
        const apiTasks = dbTasks.map(toApiTask);
        res.send(apiTasks);
    } catch (error) {
        console.error(`Error fetching tasks for project ${projectId}:`, error);
        res.status(500).send({ message: 'Error fetching tasks', error: error.message });
    }
});

// **MODIFIED ENDPOINT**
app.post('/projects/:projectId/upload', authenticateToken, upload.single('file'), async (req, res) => {
    const projectId = parseInt(req.params.projectId, 10);
    if (isNaN(projectId)) {
        // Clean up the uploaded file if project ID is invalid
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).send({ message: 'Invalid project ID' });
    }
    
    if (!req.file) {
        return res.status(400).send({ message: 'No file uploaded.' });
    }

    const cleanup = () => fs.unlink(req.file.path, (err) => {
        if (err) console.error("Failed to delete temp file:", req.file.path, err);
    });

    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            cleanup();
            return res.status(404).send({ message: 'Project not found or you do not have permission' });
        }

        const form = new FormData();
        form.append('file', fs.createReadStream(req.file.path), req.file.originalname);

        const response = await axios.post('http://localhost:8080/upload.php', form, {
            headers: {
                ...form.getHeaders(),
            },
        });

        if (response.data && response.data.success) {
            // Save file info to the database
            await knex('project_files').insert({
                project_id: projectId,
                file_path: response.data.filePath,
                file_name: req.file.originalname,
            });
            res.status(200).send(response.data);
        } else {
            // If PHP script returns an error
            res.status(400).send(response.data);
        }

    } catch (error) {
        console.error('Error proxying file to PHP service:', error.message);
        res.status(500).send({ message: 'Error uploading file', error: error.message });
    } finally {
        cleanup();
    }
});

// **NEW ENDPOINT**
app.get('/projects/:projectId/files', authenticateToken, async (req, res) => {
    const projectId = parseInt(req.params.projectId, 10);
    if (isNaN(projectId)) {
        return res.status(400).send({ message: 'Invalid project ID' });
    }
    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            return res.status(404).send({ message: 'Project not found or you do not have permission' });
        }
        const files = await knex('project_files').where({ project_id: projectId });
        res.send(files);
    } catch (error) {
        console.error(`Error fetching files for project ${projectId}:`, error);
        res.status(500).send({ message: 'Error fetching files', error: a.message });
    }
});


// **MODIFIED ENDPOINT for POSTing data**
app.post('/projects/:projectId/analytics', authenticateToken, async (req, res) => {
    const projectId = parseInt(req.params.projectId, 10);
    const { data } = req.body;

    if (isNaN(projectId)) {
        return res.status(400).json({ message: 'Invalid project ID' });
    }
    if (!data) {
        return res.status(400).json({ message: 'Analytics data is required' });
    }

    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            return res.status(404).json({ message: 'Project not found or permission denied' });
        }

        await knex('project_analytics').insert({
            project_id: projectId,
            data: JSON.stringify(data),
        });

        res.status(201).json({ message: 'Analytics data recorded successfully' });
    } catch (error) {
        console.error(`Error saving analytics for project ${projectId}:`, error);
        res.status(500).json({ message: 'Failed to save analytics data', error: error.message });
    }
});

// **NEW ENDPOINT for GETting data**
app.get('/projects/:projectId/analytics', authenticateToken, async (req, res) => {
    const projectId = parseInt(req.params.projectId, 10);
    if (isNaN(projectId)) {
        return res.status(400).send({ message: 'Invalid project ID' });
    }
    try {
        const project = await knex('projects').where({ id: projectId, user_id: req.user.id }).first();
        if (!project) {
            return res.status(404).send({ message: 'Project not found or you do not have permission' });
        }
        
        // This is a simple aggregation. For more complex analytics, you might use the Python service.
        const result = await knex('project_analytics')
            .where({ project_id: projectId })
            .count('id as total_entries');
            
        res.status(200).send(result[0]);
    } catch (error) {
        console.error(`Error fetching analytics for project ${projectId}:`, error);
        res.status(500).send({ message: 'Error fetching analytics', error: error.message });
    }
});


app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
