const axios = require('axios');
const ASANA_ACCESS_TOKEN = '2/1211435519413317/1211549947364654:8d866f2daa83bb5ac70ac93d89595ee4';
const PROJECT_ID = '1211435697114517';
const POLL_INTERVAL = 10000; 
let lastAssignees = {};
async function fetchTasks() {
    const url = `https://app.asana.com/api/1.0/projects/${PROJECT_ID}/tasks`;
    const params = { opt_fields: 'name,assignee.gid,assignee.name' };

    try {
        const res = await axios.get(url, {
            headers: { Authorization: `Bearer ${ASANA_ACCESS_TOKEN}` },
            params
        });
        return res.data.data;
    } catch (err) {
        console.error('Error fetching tasks:', err.response ? err.response.data : err.message);
        return [];
    }
}

async function fetchSubtasks(taskId) {
    const url = `https://app.asana.com/api/1.0/tasks/${taskId}/subtasks`;
    const params = { opt_fields: 'name,assignee.gid,assignee.name' };

    try {
        const res = await axios.get(url, {
            headers: { Authorization: `Bearer ${ASANA_ACCESS_TOKEN}` },
            params
        });
        return res.data.data;
    } catch (err) {
        console.error(`Error fetching subtasks for task ${taskId}:`, err.response ? err.response.data : err.message);
        return [];
    }
}

async function postComment(taskId, oldAssignee, newAssignee) {
    const url = `https://app.asana.com/api/1.0/tasks/${taskId}/stories`;
    const payload = {
        data: { text: `Assignee changed from **${oldAssignee}** → **${newAssignee}**` }
    };

    try {
        await axios.post(url, payload, {
            headers: {
                Authorization: `Bearer ${ASANA_ACCESS_TOKEN}`,
                'Content-Type': 'application/json'
            }
        });
        console.log(`Comment posted for task ${taskId}`);
    } catch (err) {
        console.error(`Failed to post comment:`, err.response ? err.response.data : err.message);
    }
}

async function processTask(task) {
    const taskId = task.gid;
    const taskName = task.name || 'No Name';
    const assigneeName = task.assignee ? task.assignee.name : 'Unassigned';

    if (lastAssignees[taskId] && lastAssignees[taskId] !== assigneeName) {
        const oldAssignee = lastAssignees[taskId];
        console.log(`Task '${taskName}' changed: ${oldAssignee} → ${assigneeName}`);
        await postComment(taskId, oldAssignee, assigneeName);
        logChange(taskId, taskName, oldAssignee, assigneeName);
    }


    lastAssignees[taskId] = assigneeName;
}
async function monitor() {
    console.log(' Monitoring started... Waiting for assignee changes...');
    const tasks = await fetchTasks();

    for (const task of tasks) {
        await processTask(task);

        const subtasks = await fetchSubtasks(task.gid);
        for (const subtask of subtasks) {
            await processTask(subtask);
        }
    }
}
setInterval(monitor, POLL_INTERVAL);
