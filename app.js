// Application State
let appData = {};
let currentWizardStep = 1;
let currentClientId = null;
let currentJobId = null;
let wizardData = {};

// Page Titles
const pageTitles = {
    'dashboard': 'Dashboard',
    'clients': 'Configure Accounts',
    'client-detail': 'Client Details',
    'configure-account': 'Configure Account',
    'loyalty-actions': 'Loyalty Actions',
    'audit': 'Alerts',
    'settings': 'Add User'
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    setupNavigation();
    setupTabs();
    setupFilters();
    renderAll();
});

// Load Data
async function loadData() {
    try {
        const response = await fetch('data.json');
        appData = await response.json();
    } catch (error) {
        console.error('Error loading data:', error);
        // Fallback to empty data structure
        appData = {
            clients: [],
            providers: [],
            ingestionJobs: [],
            loyaltyActions: [],
            auditLogs: [],
            featureToggles: []
        };
    }
}

// Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.getAttribute('data-page');
            showPage(page);
        });
    });
}

function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.add('hidden');
    });
    
    // Remove active class from nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Show selected page
    const pageElement = document.getElementById(`page-${pageName}`);
    if (pageElement) {
        pageElement.classList.remove('hidden');
        pageElement.classList.add('active');
    }
    
    // Update nav active state
    const navItem = document.querySelector(`[data-page="${pageName}"]`);
    if (navItem) {
        navItem.classList.add('active');
    }
    
    // Update page title
    const title = pageTitles[pageName] || pageName;
    document.getElementById('page-title').textContent = title;
    
    // Render page-specific content
    renderPage(pageName);
}

function renderPage(pageName) {
    switch(pageName) {
        case 'clients':
            renderClients();
            break;
        case 'client-detail':
            if (currentClientId) {
                renderClientDetail(currentClientId);
            }
            break;
        case 'configure-account':
            if (currentClientId) {
                renderConfigureAccount(currentClientId);
            }
            break;
        case 'audit':
            renderAudit();
            break;
        case 'settings':
            renderAddUser();
            break;
    }
}

function renderAll() {
    renderClients();
    renderAudit();
}

// Clients
function renderClients() {
    const tbody = document.getElementById('clients-table-body');
    if (!tbody) return;
    
    if (appData.clients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <div class="empty-state-icon">🏢</div>
                    <div>No clients yet</div>
                    <button class="btn btn-primary mt-md" onclick="openWizard('create-client')">
                        Provision First Client
                    </button>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = appData.clients.map(client => {
        // Calculate API Status based on providers and ingestion jobs
        const providers = appData.providers.filter(p => p.clientId === client.id);
        const jobs = appData.ingestionJobs.filter(j => j.clientId === client.id);
        
        let apiStatus = 'healthy';
        let apiStatusClass = 'success';
        let hasIssues = false;
        
        // Check provider validation status
        const invalidProviders = providers.filter(p => p.validation && p.validation.status === 'invalid');
        const failedJobs = jobs.filter(j => j.status === 'Failed');
        const pausedJobs = jobs.filter(j => j.status === 'Paused');
        
        if (invalidProviders.length > 0 || failedJobs.length > 0) {
            apiStatus = 'error';
            apiStatusClass = 'error';
            hasIssues = true;
        } else if (pausedJobs.length > 0) {
            apiStatus = 'warning';
            apiStatusClass = 'warning';
            hasIssues = true;
        }
        
        return `
        <tr>
            <td><strong>${client.name}</strong></td>
            <td>${client.subdomain}</td>
            <td><code>${client.orgId}</code></td>
            <td>${client.locations}</td>
            <td>${client.providers.join(', ')}</td>
            <td>
                <span class="badge badge-${apiStatusClass}" style="cursor: pointer;" onclick="viewApiStatus('${client.id}')" title="Click to view API status details">
                    ${apiStatus === 'healthy' ? '✓ Healthy' : apiStatus === 'warning' ? '⚠ Warning' : '✗ Error'}
                </span>
            </td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="viewClient('${client.id}')">
                    ⚙️ Configure Account
                </button>
            </td>
        </tr>
    `;
    }).join('');
}

function viewClient(clientId) {
    currentClientId = clientId;
    showPage('client-detail');
}

function configureAccount(clientId) {
    currentClientId = clientId;
    const client = appData.clients.find(c => c.id === clientId);
    if (client) {
        document.getElementById('page-title').textContent = `Configure Account - ${client.name}`;
    }
    showPage('configure-account');
}

function viewApiStatus(clientId) {
    const client = appData.clients.find(c => c.id === clientId);
    if (!client) return;
    
    const providers = appData.providers.filter(p => p.clientId === client.id);
    const jobs = appData.ingestionJobs.filter(j => j.clientId === client.id);
    
    const drawer = document.getElementById('api-status-drawer');
    const overlay = document.getElementById('api-status-drawer-overlay');
    const body = document.getElementById('api-status-body');
    const title = document.getElementById('api-status-title');
    
    title.textContent = `${client.name} - API Status`;
    
    // Calculate overall status
    const invalidProviders = providers.filter(p => p.validation && p.validation.status === 'invalid');
    const failedJobs = jobs.filter(j => j.status === 'Failed');
    const pausedJobs = jobs.filter(j => j.status === 'Paused');
    
    let overallStatus = 'healthy';
    let overallStatusClass = 'success';
    if (invalidProviders.length > 0 || failedJobs.length > 0) {
        overallStatus = 'error';
        overallStatusClass = 'error';
    } else if (pausedJobs.length > 0) {
        overallStatus = 'warning';
        overallStatusClass = 'warning';
    }
    
    body.innerHTML = `
        <div style="margin-bottom: var(--spacing-lg);">
            <div class="card">
                <div class="card-header">
                    <h4>Overall Status</h4>
                    <span class="badge badge-${overallStatusClass}">
                        ${overallStatus === 'healthy' ? '✓ Healthy' : overallStatus === 'warning' ? '⚠ Warning' : '✗ Error'}
                    </span>
                </div>
                <div style="padding: var(--spacing-md);">
                    <div style="display: flex; justify-content: space-between; margin-bottom: var(--spacing-sm);">
                        <span>Total Providers</span>
                        <strong>${providers.length}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: var(--spacing-sm);">
                        <span>Active Jobs</span>
                        <strong>${jobs.filter(j => j.status === 'Running' || j.status === 'Succeeded').length}</strong>
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span>Issues</span>
                        <strong style="color: ${invalidProviders.length + failedJobs.length > 0 ? 'var(--color-error)' : 'var(--color-neutral-600)'};">
                            ${invalidProviders.length + failedJobs.length}
                        </strong>
                    </div>
                </div>
            </div>
        </div>
        
        <div style="margin-bottom: var(--spacing-lg);">
            <h4 style="margin-bottom: var(--spacing-md);">Provider Status</h4>
            ${providers.length === 0 ? `
                <div class="empty-state">
                    <div>No providers configured</div>
                </div>
            ` : providers.map(p => `
                <div class="card" style="margin-bottom: var(--spacing-md);">
                    <div class="card-header">
                        <div>
                            <strong>${p.name}</strong>
                        </div>
                        <span class="badge badge-${p.validation && p.validation.status === 'valid' ? 'success' : 'error'}">
                            ${p.validation && p.validation.status === 'valid' ? '✓ Valid' : '✗ Invalid'}
                        </span>
                    </div>
                    <div style="padding: var(--spacing-md);">
                        <div style="margin-bottom: var(--spacing-sm);">
                            <div style="font-size: var(--font-size-xs); color: var(--color-neutral-600); margin-bottom: var(--spacing-xs);">
                                Credentials
                            </div>
                            <div style="font-size: var(--font-size-sm);">
                                Key ID: <code>${p.credentials.keyId}</code>
                            </div>
                            <div style="font-size: var(--font-size-sm); margin-top: var(--spacing-xs);">
                                Status: <span class="badge badge-${p.credentials.status === 'valid' ? 'success' : 'error'}">${p.credentials.status}</span>
                            </div>
                        </div>
                        ${p.validation && p.validation.checks ? `
                            <div>
                                <div style="font-size: var(--font-size-xs); color: var(--color-neutral-600); margin-bottom: var(--spacing-xs);">
                                    Validation Checks
                                </div>
                                ${p.validation.checks.map(check => `
                                    <div style="display: flex; align-items: center; gap: var(--spacing-sm); margin-bottom: var(--spacing-xs);">
                                        <span class="badge badge-${check.status === 'passed' ? 'success' : 'error'}">
                                            ${check.status === 'passed' ? '✓' : '✗'}
                                        </span>
                                        <span style="font-size: var(--font-size-sm);">${check.name}</span>
                                        ${check.error ? `
                                            <span style="font-size: var(--font-size-xs); color: var(--color-error);">
                                                ${check.error}
                                            </span>
                                        ` : ''}
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                        <div style="font-size: var(--font-size-xs); color: var(--color-neutral-600); margin-top: var(--spacing-sm);">
                            Last checked: ${p.validation && p.validation.lastChecked ? formatDate(p.validation.lastChecked) : 'Never'}
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div>
            <h4 style="margin-bottom: var(--spacing-md);">Recent API Activity</h4>
            ${jobs.length === 0 ? `
                <div class="empty-state">
                    <div>No ingestion jobs found</div>
                </div>
            ` : jobs.slice(0, 5).map(job => `
                <div class="card" style="margin-bottom: var(--spacing-md);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--spacing-sm);">
                        <div>
                            <strong>${job.providerName} - ${job.type}</strong>
                        </div>
                        <span class="badge badge-${getStatusBadgeClass(job.status)}">${job.status}</span>
                    </div>
                    <div style="font-size: var(--font-size-sm); color: var(--color-neutral-600);">
                        Updated: ${formatDate(job.updatedAt)}
                    </div>
                    ${job.error ? `
                        <div style="margin-top: var(--spacing-sm); padding: var(--spacing-sm); background: var(--color-error-light); border-radius: 4px;">
                            <div style="font-size: var(--font-size-xs); font-weight: var(--font-weight-semibold);">
                                ${job.error.code}
                            </div>
                            <div style="font-size: var(--font-size-xs);">
                                ${job.error.message}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `).join('')}
        </div>
    `;
    
    drawer.classList.add('active');
    overlay.classList.add('active');
}

function renderConfigureAccount(clientId) {
    const client = appData.clients.find(c => c.id === clientId);
    if (!client) return;
    
    document.getElementById('configure-account-title').textContent = `Configure Account - ${client.name}`;
    
    // Setup tabs
    const tabs = document.querySelectorAll('#page-configure-account .tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const tabName = tab.getAttribute('data-tab');
            renderConfigureAccountTab(tabName, client);
        });
    });
    
    // Render default tab
    renderConfigureAccountTab('locations', client);
}

function renderConfigureAccountTab(tabName, client) {
    const content = document.getElementById('configure-account-content');
    
    switch(tabName) {
        case 'locations':
            // Get or generate locations for this client
            if (!appData.clientLocations) appData.clientLocations = {};
            if (!appData.clientLocations[client.id]) {
                // Generate sample locations
                const locationCount = client.locations || 0;
                appData.clientLocations[client.id] = Array.from({ length: locationCount }, (_, i) => ({
                    id: `loc-${client.id}-${i + 1}`,
                    name: `Location ${i + 1}`,
                    address: `${i + 1} Main Street, City, State`,
                    enabled: i % 3 !== 1,
                    createdAt: new Date().toISOString()
                }));
            }
            const locations = appData.clientLocations[client.id];
            
            content.innerHTML = `
                <div class="card-header" style="margin-bottom: var(--spacing-md);">
                    <h3>Locations</h3>
                    <button class="btn btn-primary" onclick="addLocation('${client.id}')">
                        ➕ Add Location
                    </button>
                </div>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Address</th>
                                <th>Enabled</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${locations.length === 0 ? `
                                <tr>
                                    <td colspan="4" class="empty-state">
                                        <div>No locations configured</div>
                                        <button class="btn btn-primary mt-md" onclick="addLocation('${client.id}')">
                                            Add First Location
                                        </button>
                                    </td>
                                </tr>
                            ` : locations.map(loc => `
                                <tr>
                                    <td><strong>${loc.name}</strong></td>
                                    <td>${loc.address}</td>
                                    <td>
                                        <label class="toggle">
                                            <input type="checkbox" ${loc.enabled ? 'checked' : ''} 
                                                   onchange="toggleLocation('${client.id}', '${loc.id}', this.checked)">
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </td>
                                    <td>
                                        <div style="display: flex; gap: var(--spacing-xs);">
                                            <button class="btn btn-sm btn-secondary" onclick="editLocation('${client.id}', '${loc.id}')">
                                                Edit
                                            </button>
                                            <button class="btn btn-sm btn-danger" onclick="deleteLocation('${client.id}', '${loc.id}')">
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
            
        case 'location-actions':
            // Get or initialize location actions for this client
            if (!appData.locationActions) appData.locationActions = {};
            if (!appData.locationActions[client.id]) {
                appData.locationActions[client.id] = [];
            }
            const locationActions = appData.locationActions[client.id];
            
            content.innerHTML = `
                <div class="card-header" style="margin-bottom: var(--spacing-md);">
                    <h3>Location Actions</h3>
                    <button class="btn btn-primary" onclick="addLocationAction('${client.id}')">
                        ➕ Add Action
                    </button>
                </div>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Category</th>
                                <th>Item Name</th>
                                <th>Cost</th>
                                <th>SMS Eligible</th>
                                <th>Real-time</th>
                                <th>Value (1-5)</th>
                                <th>Role</th>
                                <th>Logic Rules</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${locationActions.length === 0 ? `
                                <tr>
                                    <td colspan="9" class="empty-state">
                                        <div>No location actions configured</div>
                                        <button class="btn btn-primary mt-md" onclick="addLocationAction('${client.id}')">
                                            Add First Action
                                        </button>
                                    </td>
                                </tr>
                            ` : locationActions.map(action => `
                                <tr>
                                    <td>${action.category}</td>
                                    <td>${action.itemName}</td>
                                    <td>$${action.cost.toFixed(2)}</td>
                                    <td>${action.smsEligible ? '✓' : '✗'}</td>
                                    <td>${action.realTime ? '✓' : '✗'}</td>
                                    <td>${action.perceivedValue}/5</td>
                                    <td>${action.requiredRole}</td>
                                    <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${action.logicRules}">
                                        ${action.logicRules}
                                    </td>
                                    <td>
                                        <div style="display: flex; gap: var(--spacing-xs);">
                                            <button class="btn btn-sm btn-secondary" onclick="editLocationAction('${client.id}', '${action.id}')">
                                                Edit
                                            </button>
                                            <button class="btn btn-sm btn-danger" onclick="deleteLocationAction('${client.id}', '${action.id}')">
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
            
        case 'budget':
            // Get or initialize budgets for this client
            if (!appData.clientBudgets) appData.clientBudgets = {};
            if (!appData.clientBudgets[client.id]) {
                // Initialize budgets from locations
                if (!appData.clientLocations) appData.clientLocations = {};
                if (!appData.clientLocations[client.id]) {
                    const locationCount = client.locations || 0;
                    appData.clientLocations[client.id] = Array.from({ length: locationCount }, (_, i) => ({
                        id: `loc-${client.id}-${i + 1}`,
                        name: `Location ${i + 1}`
                    }));
                }
                appData.clientBudgets[client.id] = appData.clientLocations[client.id].map(loc => ({
                    locationId: loc.id,
                    locationName: loc.name,
                    monthlyBudget: 0,
                    currentSpent: 0,
                    period: new Date().toISOString().slice(0, 7) // YYYY-MM
                }));
            }
            const budgets = appData.clientBudgets[client.id];
            
            content.innerHTML = `
                <div class="card-header" style="margin-bottom: var(--spacing-md);">
                    <h3>Budget Management</h3>
                    <div style="font-size: var(--font-size-sm); color: var(--color-neutral-600);">
                        Set monthly budgets for in-store loyalty actions at each location
                    </div>
                </div>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Location</th>
                                <th>Monthly Budget</th>
                                <th>Current Spent</th>
                                <th>Remaining</th>
                                <th>Period</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${budgets.length === 0 ? `
                                <tr>
                                    <td colspan="6" class="empty-state">
                                        <div>No locations found. Add locations first.</div>
                                    </td>
                                </tr>
                            ` : budgets.map(budget => {
                                const remaining = budget.monthlyBudget - budget.currentSpent;
                                const remainingClass = remaining < 0 ? 'error' : remaining < budget.monthlyBudget * 0.2 ? 'warning' : 'success';
                                return `
                                <tr>
                                    <td><strong>${budget.locationName}</strong></td>
                                    <td>
                                        <input type="number" 
                                               class="form-input" 
                                               style="width: 120px;" 
                                               value="${budget.monthlyBudget}" 
                                               onchange="updateBudget('${client.id}', '${budget.locationId}', this.value)"
                                               min="0" 
                                               step="0.01">
                                    </td>
                                    <td>$${budget.currentSpent.toFixed(2)}</td>
                                    <td>
                                        <span class="badge badge-${remainingClass}">
                                            $${remaining.toFixed(2)}
                                        </span>
                                    </td>
                                    <td>${budget.period}</td>
                                    <td>
                                        <button class="btn btn-sm btn-secondary" onclick="viewBudgetHistory('${client.id}', '${budget.locationId}')">
                                            History
                                        </button>
                                    </td>
                                </tr>
                            `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
    }
}

function viewClientLogs(clientId) {
    const client = appData.clients.find(c => c.id === clientId);
    if (!client) return;
    
    const jobs = appData.ingestionJobs.filter(j => j.clientId === clientId);
    const drawer = document.getElementById('client-logs-drawer');
    const overlay = document.getElementById('client-logs-drawer-overlay');
    const body = document.getElementById('client-logs-body');
    const title = document.getElementById('client-logs-title');
    
    title.textContent = `${client.name} - Ingestion Logs`;
    
    if (jobs.length === 0) {
        body.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">⚡</div>
                <div>No ingestion jobs found for this client</div>
            </div>
        `;
    } else {
        body.innerHTML = `
            <div style="margin-bottom: var(--spacing-lg);">
                <div style="display: flex; gap: var(--spacing-sm); margin-bottom: var(--spacing-md);">
                    <select class="form-input" style="width: auto; flex: 1;" id="client-logs-filter" onchange="filterClientLogs('${clientId}')">
                        <option value="all">All Status</option>
                        <option value="running">Running</option>
                        <option value="failed">Failed</option>
                        <option value="paused">Paused</option>
                        <option value="succeeded">Succeeded</option>
                        <option value="pending">Pending</option>
                    </select>
                </div>
            </div>
            <div style="display: flex; flex-direction: column; gap: var(--spacing-md);">
                ${jobs.map(job => `
                    <div class="card" style="margin-bottom: 0;">
                        <div class="card-header" style="padding-bottom: var(--spacing-sm);">
                            <div>
                                <div style="font-weight: var(--font-weight-semibold); margin-bottom: var(--spacing-xs);">
                                    ${job.providerName} - ${job.type}
                                </div>
                                <div style="display: flex; align-items: center; gap: var(--spacing-sm);">
                                    <span class="badge badge-${getStatusBadgeClass(job.status)}">${job.status}</span>
                                    <span style="font-size: var(--font-size-xs); color: var(--color-neutral-600);">
                                        Updated: ${formatDate(job.updatedAt)}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div style="padding-top: var(--spacing-md);">
                            ${job.progress > 0 ? `
                                <div style="margin-bottom: var(--spacing-sm);">
                                    <div class="progress-bar">
                                        <div class="progress-fill" style="width: ${job.progress}%"></div>
                                    </div>
                                    <div style="font-size: var(--font-size-sm); margin-top: var(--spacing-xs); color: var(--color-neutral-600);">
                                        ${job.progress}% (${job.recordsProcessed.toLocaleString()} / ${job.totalRecords.toLocaleString()} records)
                                        ${job.eta ? ` • ETA: ${job.eta}` : ''}
                                    </div>
                                </div>
                            ` : ''}
                            ${job.error ? `
                                <div style="padding: var(--spacing-md); background: var(--color-error-light); border-radius: 6px; margin-bottom: var(--spacing-sm);">
                                    <div style="font-weight: var(--font-weight-semibold); margin-bottom: var(--spacing-xs);">
                                        ${job.error.code}
                                    </div>
                                    <div style="font-size: var(--font-size-sm); margin-bottom: var(--spacing-sm);">
                                        ${job.error.message}
                                    </div>
                                    ${job.traceId ? `
                                        <div style="display: flex; align-items: center; gap: var(--spacing-sm);">
                                            <span style="font-size: var(--font-size-xs); color: var(--color-neutral-600);">Trace ID: </span>
                                            <code style="font-size: var(--font-size-xs);">${job.traceId}</code>
                                            <button class="btn btn-sm btn-secondary" onclick="copyToClipboard('${job.traceId}')">
                                                Copy
                                            </button>
                                        </div>
                                    ` : ''}
                                </div>
                            ` : ''}
                            ${job.affectedLocations ? `
                                <div style="margin-bottom: var(--spacing-sm);">
                                    <div style="font-size: var(--font-size-xs); font-weight: var(--font-weight-medium); color: var(--color-neutral-600); margin-bottom: var(--spacing-xs);">
                                        Affected Locations:
                                    </div>
                                    <div style="font-size: var(--font-size-sm);">
                                        ${job.affectedLocations.join(', ')}
                                    </div>
                                </div>
                            ` : ''}
                            <div style="display: flex; gap: var(--spacing-sm); margin-top: var(--spacing-md);">
                                <button class="btn btn-sm btn-secondary" onclick="viewJob('${job.id}')">
                                    View Details
                                </button>
                                ${job.status === 'Failed' ? `
                                    <button class="btn btn-sm btn-primary" onclick="retryJob('${job.id}'); filterClientLogs('${clientId}');">
                                        Retry
                                    </button>
                                ` : ''}
                                ${job.status === 'Running' ? `
                                    <button class="btn btn-sm btn-warning" onclick="pauseJob('${job.id}'); filterClientLogs('${clientId}');">
                                        Pause
                                    </button>
                                ` : ''}
                                ${job.status === 'Paused' ? `
                                    <button class="btn btn-sm btn-success" onclick="resumeJob('${job.id}'); filterClientLogs('${clientId}');">
                                        Resume
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    drawer.classList.add('active');
    overlay.classList.add('active');
}

function filterClientLogs(clientId) {
    const filter = document.getElementById('client-logs-filter')?.value || 'all';
    const client = appData.clients.find(c => c.id === clientId);
    if (!client) return;
    
    let jobs = appData.ingestionJobs.filter(j => j.clientId === clientId);
    
    if (filter !== 'all') {
        jobs = jobs.filter(job => job.status.toLowerCase() === filter.toLowerCase());
    }
    
    const body = document.getElementById('client-logs-body');
    const jobsContainer = body.querySelector('div[style*="flex-direction: column"]');
    
    if (!jobsContainer) {
        viewClientLogs(clientId); // Re-render if container not found
        return;
    }
    
    if (jobs.length === 0) {
        jobsContainer.innerHTML = `
            <div class="empty-state">
                <div>No jobs found with status: ${filter}</div>
            </div>
        `;
        return;
    }
    
    jobsContainer.innerHTML = jobs.map(job => `
        <div class="card" style="margin-bottom: 0;">
            <div class="card-header" style="padding-bottom: var(--spacing-sm);">
                <div>
                    <div style="font-weight: var(--font-weight-semibold); margin-bottom: var(--spacing-xs);">
                        ${job.providerName} - ${job.type}
                    </div>
                    <div style="display: flex; align-items: center; gap: var(--spacing-sm);">
                        <span class="badge badge-${getStatusBadgeClass(job.status)}">${job.status}</span>
                        <span style="font-size: var(--font-size-xs); color: var(--color-neutral-600);">
                            Updated: ${formatDate(job.updatedAt)}
                        </span>
                    </div>
                </div>
            </div>
            <div style="padding-top: var(--spacing-md);">
                ${job.progress > 0 ? `
                    <div style="margin-bottom: var(--spacing-sm);">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${job.progress}%"></div>
                        </div>
                        <div style="font-size: var(--font-size-sm); margin-top: var(--spacing-xs); color: var(--color-neutral-600);">
                            ${job.progress}% (${job.recordsProcessed.toLocaleString()} / ${job.totalRecords.toLocaleString()} records)
                            ${job.eta ? ` • ETA: ${job.eta}` : ''}
                        </div>
                    </div>
                ` : ''}
                ${job.error ? `
                    <div style="padding: var(--spacing-md); background: var(--color-error-light); border-radius: 6px; margin-bottom: var(--spacing-sm);">
                        <div style="font-weight: var(--font-weight-semibold); margin-bottom: var(--spacing-xs);">
                            ${job.error.code}
                        </div>
                        <div style="font-size: var(--font-size-sm); margin-bottom: var(--spacing-sm);">
                            ${job.error.message}
                        </div>
                        ${job.traceId ? `
                            <div style="display: flex; align-items: center; gap: var(--spacing-sm);">
                                <span style="font-size: var(--font-size-xs); color: var(--color-neutral-600);">Trace ID: </span>
                                <code style="font-size: var(--font-size-xs);">${job.traceId}</code>
                                <button class="btn btn-sm btn-secondary" onclick="copyToClipboard('${job.traceId}')">
                                    Copy
                                </button>
                            </div>
                        ` : ''}
                    </div>
                ` : ''}
                ${job.affectedLocations ? `
                    <div style="margin-bottom: var(--spacing-sm);">
                        <div style="font-size: var(--font-size-xs); font-weight: var(--font-weight-medium); color: var(--color-neutral-600); margin-bottom: var(--spacing-xs);">
                            Affected Locations:
                        </div>
                        <div style="font-size: var(--font-size-sm);">
                            ${job.affectedLocations.join(', ')}
                        </div>
                    </div>
                ` : ''}
                <div style="display: flex; gap: var(--spacing-sm); margin-top: var(--spacing-md);">
                    <button class="btn btn-sm btn-secondary" onclick="viewJob('${job.id}')">
                        View Details
                    </button>
                    ${job.status === 'Failed' ? `
                        <button class="btn btn-sm btn-primary" onclick="retryJob('${job.id}'); filterClientLogs('${clientId}');">
                            Retry
                        </button>
                    ` : ''}
                    ${job.status === 'Running' ? `
                        <button class="btn btn-sm btn-warning" onclick="pauseJob('${job.id}'); filterClientLogs('${clientId}');">
                            Pause
                        </button>
                    ` : ''}
                    ${job.status === 'Paused' ? `
                        <button class="btn btn-sm btn-success" onclick="resumeJob('${job.id}'); filterClientLogs('${clientId}');">
                            Resume
                        </button>
                    ` : ''}
                </div>
            </div>
        </div>
    `).join('');
}

function renderClientDetail(clientId) {
    const client = appData.clients.find(c => c.id === clientId);
    if (!client) return;
    
    document.getElementById('client-detail-name').textContent = client.name;
    
    // Setup tabs
    setupClientTabs(client);
}

function setupClientTabs(client) {
    const tabs = document.querySelectorAll('#page-client-detail .tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const tabName = tab.getAttribute('data-tab');
            renderClientTab(tabName, client);
        });
    });
    
    // Render default tab
    renderClientTab('overview', client);
}

function renderClientTab(tabName, client) {
    const content = document.getElementById('client-detail-content');
    
    switch(tabName) {
        case 'overview':
            content.innerHTML = `
                <div class="form-group">
                    <div class="form-label">Name</div>
                    <div>${client.name}</div>
                </div>
                <div class="form-group">
                    <div class="form-label">Subdomain</div>
                    <div>${client.subdomain}</div>
                </div>
                <div class="form-group">
                    <div class="form-label">Org ID</div>
                    <div><code>${client.orgId}</code></div>
                </div>
                <div class="form-group">
                    <div class="form-label">Locations</div>
                    <div>${client.locations}</div>
                </div>
                <div class="form-group">
                    <div class="form-label">Providers</div>
                    <div>${client.providers.join(', ')}</div>
                </div>
                <div class="form-group">
                    <div class="form-label">Ingestion State</div>
                    <div>
                        Historical: <span class="badge badge-info">${client.ingestionState.historical}</span><br>
                        Streaming: <span class="badge badge-${client.ingestionState.streaming === 'paused' ? 'warning' : 'success'}">${client.ingestionState.streaming}</span>
                    </div>
                </div>
            `;
            break;
        case 'toggles':
            renderClientFeatureToggles(content, client);
            break;
        case 'locations':
            // Get or generate locations for this client
            if (!appData.clientLocations) appData.clientLocations = {};
            if (!appData.clientLocations[client.id]) {
                // Generate sample locations
                const locationCount = client.locations || 0;
                appData.clientLocations[client.id] = Array.from({ length: locationCount }, (_, i) => ({
                    id: `loc-${client.id}-${i + 1}`,
                    name: `Location ${i + 1}`,
                    address: `${i + 1} Main Street, City, State`,
                    enabled: i % 3 !== 1,
                    createdAt: new Date().toISOString()
                }));
            }
            const locations = appData.clientLocations[client.id];
            
            // Get or initialize budgets for locations
            if (!appData.clientBudgets) appData.clientBudgets = {};
            if (!appData.clientBudgets[client.id]) {
                appData.clientBudgets[client.id] = locations.map(loc => ({
                    locationId: loc.id,
                    monthlyBudget: 0,
                    currentSpent: 0
                }));
            }
            const budgets = appData.clientBudgets[client.id];
            
            content.innerHTML = `
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Address</th>
                                <th>Activate</th>
                                <th>Monthly Budget</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${locations.length === 0 ? `
                                <tr>
                                    <td colspan="4" class="empty-state">
                                        <div>No locations configured</div>
                                    </td>
                                </tr>
                            ` : locations.map(loc => {
                                const budget = budgets.find(b => b.locationId === loc.id) || { monthlyBudget: 0 };
                                return `
                                <tr>
                                    <td><strong>${loc.name}</strong></td>
                                    <td>${loc.address}</td>
                                    <td>
                                        <label class="toggle">
                                            <input type="checkbox" ${loc.enabled ? 'checked' : ''} 
                                                   onchange="toggleLocation('${client.id}', '${loc.id}', this.checked)">
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </td>
                                    <td>
                                        <input type="number" 
                                               class="form-input" 
                                               style="width: 150px;" 
                                               value="${budget.monthlyBudget}" 
                                               onchange="updateLocationBudget('${client.id}', '${loc.id}', this.value)"
                                               min="0" 
                                               step="0.01"
                                               placeholder="0.00">
                                    </td>
                                </tr>
                            `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
        case 'loyalty-actions':
            // Get or initialize client-specific loyalty actions
            if (!appData.clientLoyaltyActions) appData.clientLoyaltyActions = {};
            if (!appData.clientLoyaltyActions[client.id]) {
                appData.clientLoyaltyActions[client.id] = [];
            }
            const clientActions = appData.clientLoyaltyActions[client.id];
            
            content.innerHTML = `
                <div class="card-header" style="margin-bottom: var(--spacing-md);">
                    <h3>Loyalty Actions</h3>
                    <div style="display: flex; gap: var(--spacing-sm);">
                        <button class="btn btn-secondary btn-sm" onclick="exportClientCSV('${client.id}')">📥 Export CSV</button>
                        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('client-csv-import-${client.id}').click()">📤 Import CSV</button>
                        <input type="file" id="client-csv-import-${client.id}" accept=".csv" style="display: none;" onchange="importClientCSV(event, '${client.id}')">
                        <button class="btn btn-primary btn-sm" onclick="addClientLoyaltyAction('${client.id}')">➕ Add</button>
                    </div>
                </div>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Category</th>
                                <th>Item Name</th>
                                <th>Cost</th>
                                <th>SMS Eligible</th>
                                <th>Real-time</th>
                                <th>Value (1-5)</th>
                                <th>Role</th>
                                <th>Logic Rules</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${clientActions.length === 0 ? `
                                <tr>
                                    <td colspan="9" class="empty-state">
                                        <div class="empty-state-icon">🎁</div>
                                        <div>No loyalty actions yet</div>
                                        <button class="btn btn-primary mt-md" onclick="addClientLoyaltyAction('${client.id}')">
                                            Add First Action
                                        </button>
                                    </td>
                                </tr>
                            ` : clientActions.map(action => `
                                <tr>
                                    <td>${action.category}</td>
                                    <td>${action.itemName}</td>
                                    <td>$${action.cost.toFixed(2)}</td>
                                    <td>${action.smsEligible ? '✓' : '✗'}</td>
                                    <td>${action.realTime ? '✓' : '✗'}</td>
                                    <td>${action.perceivedValue}/5</td>
                                    <td>${action.requiredRole}</td>
                                    <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${action.logicRules}">
                                        ${action.logicRules}
                                    </td>
                                    <td>
                                        <div style="display: flex; gap: var(--spacing-xs);">
                                            <button class="btn btn-sm btn-secondary" onclick="editClientLoyaltyAction('${client.id}', '${action.id}')">
                                                Edit
                                            </button>
                                            <button class="btn btn-sm btn-danger" onclick="deleteClientLoyaltyAction('${client.id}', '${action.id}')">
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
        default:
            content.innerHTML = `<p>Content for ${tabName} tab</p>`;
    }
}

function renderClientFeatureToggles(container, client) {
    container.innerHTML = appData.featureToggles.map(toggle => `
        <div class="card" style="margin-bottom: var(--spacing-md);">
            <div class="card-header">
                <div>
                    <strong>${toggle.name}</strong>
                    <div style="font-size: var(--font-size-sm); color: var(--color-neutral-600); margin-top: var(--spacing-xs);">
                        ${toggle.description}
                    </div>
                </div>
                <label class="toggle">
                    <input type="checkbox" ${toggle.enabled ? 'checked' : ''} 
                           onchange="toggleFeature('${toggle.id}', this.checked)">
                    <span class="toggle-slider"></span>
                </label>
            </div>
            <div style="margin-top: var(--spacing-md);">
                <div class="form-label">Store-level Settings</div>
                ${toggle.stores.map(store => `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: var(--spacing-sm) 0; border-bottom: 1px solid var(--color-neutral-200);">
                        <span>${store.name}</span>
                        <label class="toggle">
                            <input type="checkbox" ${store.enabled ? 'checked' : ''}
                                   onchange="toggleStoreFeature('${toggle.id}', '${store.id}', this.checked)">
                            <span class="toggle-slider"></span>
                        </label>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

// Ingestion
function renderIngestion() {
    const tbody = document.getElementById('ingestion-table-body');
    if (!tbody) return;
    
    const filter = document.getElementById('ingestion-filter')?.value || 'all';
    let jobs = appData.ingestionJobs;
    
    if (filter !== 'all') {
        jobs = jobs.filter(job => job.status.toLowerCase() === filter.toLowerCase());
    }
    
    if (jobs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <div class="empty-state-icon">⚡</div>
                    <div>No ingestion jobs found</div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = jobs.map(job => `
        <tr>
            <td>${job.clientName}</td>
            <td>${job.providerName}</td>
            <td>${job.type}</td>
            <td><span class="badge badge-${getStatusBadgeClass(job.status)}">${job.status}</span></td>
            <td>
                ${job.progress > 0 ? `
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${job.progress}%"></div>
                    </div>
                    <div style="font-size: var(--font-size-xs); margin-top: var(--spacing-xs);">
                        ${job.progress}%${job.eta ? ` • ETA: ${job.eta}` : ''}
                    </div>
                ` : '-'}
            </td>
            <td>${formatDate(job.updatedAt)}</td>
            <td>
                <div style="display: flex; gap: var(--spacing-xs);">
                    <button class="btn btn-sm btn-secondary" onclick="viewJob('${job.id}')">
                        View
                    </button>
                    ${job.status === 'Failed' ? `
                        <button class="btn btn-sm btn-primary" onclick="retryJob('${job.id}')">
                            Retry
                        </button>
                    ` : ''}
                    ${job.status === 'Running' ? `
                        <button class="btn btn-sm btn-warning" onclick="pauseJob('${job.id}')">
                            Pause
                        </button>
                    ` : ''}
                    ${job.status === 'Paused' ? `
                        <button class="btn btn-sm btn-success" onclick="resumeJob('${job.id}')">
                            Resume
                        </button>
                    ` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function setupFilters() {
    const auditFilter = document.getElementById('audit-severity-filter');
    if (auditFilter) {
        auditFilter.addEventListener('change', () => {
            renderAudit();
        });
    }
}

function viewJob(jobId) {
    currentJobId = jobId;
    const job = appData.ingestionJobs.find(j => j.id === jobId);
    if (!job) return;
    
    const drawer = document.getElementById('job-drawer');
    const overlay = document.getElementById('job-drawer-overlay');
    const body = document.getElementById('job-drawer-body');
    
    body.innerHTML = `
        <div class="form-group">
            <div class="form-label">Client</div>
            <div>${job.clientName}</div>
        </div>
        <div class="form-group">
            <div class="form-label">Provider</div>
            <div>${job.providerName}</div>
        </div>
        <div class="form-group">
            <div class="form-label">Type</div>
            <div>${job.type}</div>
        </div>
        <div class="form-group">
            <div class="form-label">Status</div>
            <div><span class="badge badge-${getStatusBadgeClass(job.status)}">${job.status}</span></div>
        </div>
        ${job.progress > 0 ? `
            <div class="form-group">
                <div class="form-label">Progress</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${job.progress}%"></div>
                </div>
                <div style="font-size: var(--font-size-sm); margin-top: var(--spacing-xs);">
                    ${job.progress}% (${job.recordsProcessed.toLocaleString()} / ${job.totalRecords.toLocaleString()} records)
                </div>
                ${job.eta ? `<div style="font-size: var(--font-size-sm); color: var(--color-neutral-600);">ETA: ${job.eta}</div>` : ''}
            </div>
        ` : ''}
        ${job.error ? `
            <div class="form-group">
                <div class="form-label">Error</div>
                <div style="padding: var(--spacing-md); background: var(--color-error-light); border-radius: 6px;">
                    <div><strong>${job.error.code}</strong></div>
                    <div style="margin-top: var(--spacing-xs);">${job.error.message}</div>
                    ${job.traceId ? `
                        <div style="margin-top: var(--spacing-sm);">
                            <span style="font-size: var(--font-size-xs); color: var(--color-neutral-600);">Trace ID: </span>
                            <code style="font-size: var(--font-size-xs);">${job.traceId}</code>
                            <button class="btn btn-sm btn-secondary" onclick="copyToClipboard('${job.traceId}')" style="margin-left: var(--spacing-sm);">
                                Copy
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
        ` : ''}
        ${job.affectedLocations ? `
            <div class="form-group">
                <div class="form-label">Affected Locations</div>
                <div>${job.affectedLocations.join(', ')}</div>
            </div>
        ` : ''}
        <div class="form-group">
            <div class="form-label">Last Updated</div>
            <div>${formatDate(job.updatedAt)}</div>
        </div>
        ${job.error ? `
            <div class="form-group" style="margin-top: var(--spacing-lg);">
                <button class="btn btn-primary" onclick="retryJob('${job.id}'); closeDrawer('job-drawer');">
                    Retry Failed Batches
                </button>
            </div>
        ` : ''}
    `;
    
    drawer.classList.add('active');
    overlay.classList.add('active');
}

function closeDrawer(drawerId) {
    const drawer = document.getElementById(drawerId);
    const overlay = document.getElementById(`${drawerId}-overlay`);
    if (drawer) drawer.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
}

// Loyalty Actions
function renderLoyaltyActions() {
    const tbody = document.getElementById('loyalty-actions-table-body');
    if (!tbody) return;
    
    if (appData.loyaltyActions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="empty-state">
                    <div class="empty-state-icon">🎁</div>
                    <div>No loyalty actions yet</div>
                    <button class="btn btn-primary mt-md" onclick="addLoyaltyAction()">
                        Add First Action
                    </button>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = appData.loyaltyActions.map(action => `
        <tr>
            <td>${action.category}</td>
            <td>${action.itemName}</td>
            <td>$${action.cost.toFixed(2)}</td>
            <td>${action.smsEligible ? '✓' : '✗'}</td>
            <td>${action.realTime ? '✓' : '✗'}</td>
            <td>${action.perceivedValue}/5</td>
            <td>${action.requiredRole}</td>
            <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${action.logicRules}">
                ${action.logicRules}
            </td>
            <td>
                <div style="display: flex; gap: var(--spacing-xs);">
                    <button class="btn btn-sm btn-secondary" onclick="editLoyaltyAction('${action.id}')">
                        Edit
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteLoyaltyAction('${action.id}')">
                        Delete
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function addLoyaltyAction() {
    const newAction = {
        id: `action-${Date.now()}`,
        category: 'Monetary',
        itemName: 'New Action',
        cost: 0,
        currency: 'USD',
        smsEligible: false,
        realTime: false,
        perceivedValue: 3,
        requiredRole: 'Server',
        logicRules: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    appData.loyaltyActions.push(newAction);
    renderLoyaltyActions();
    showToast('Loyalty action added', 'success');
}

function editLoyaltyAction(actionId) {
    const action = appData.loyaltyActions.find(a => a.id === actionId);
    if (!action) return;
    
    // Simple inline edit - in a real app, this would open a modal
    const newName = prompt('Item Name:', action.itemName);
    if (newName !== null) {
        action.itemName = newName;
        action.updatedAt = new Date().toISOString();
        renderLoyaltyActions();
        showToast('Loyalty action updated', 'success');
    }
}

function deleteLoyaltyAction(actionId) {
    if (confirm('Are you sure you want to delete this loyalty action?')) {
        appData.loyaltyActions = appData.loyaltyActions.filter(a => a.id !== actionId);
        renderLoyaltyActions();
        showToast('Loyalty action deleted', 'success');
    }
}

function exportCSV() {
    const headers = ['Category', 'Item Name', 'Cost', 'SMS Eligible', 'Real-time', 'Value (1-5)', 'Role', 'Logic Rules'];
    const rows = appData.loyaltyActions.map(action => [
        action.category,
        action.itemName,
        action.cost,
        action.smsEligible ? 'Yes' : 'No',
        action.realTime ? 'Yes' : 'No',
        action.perceivedValue,
        action.requiredRole,
        action.logicRules
    ]);
    
    const csv = [headers, ...rows].map(row => 
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `loyalty-actions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    showToast('CSV exported successfully', 'success');
}

function importCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        
        // Simple CSV parsing - in production, use a proper CSV parser
        const imported = lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.replace(/^"|"$/g, '').trim());
            return {
                id: `action-${Date.now()}-${Math.random()}`,
                category: values[0] || 'Monetary',
                itemName: values[1] || 'Imported Action',
                cost: parseFloat(values[2]) || 0,
                currency: 'USD',
                smsEligible: values[3] === 'Yes',
                realTime: values[4] === 'Yes',
                perceivedValue: parseInt(values[5]) || 3,
                requiredRole: values[6] || 'Server',
                logicRules: values[7] || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
        });
        
        appData.loyaltyActions.push(...imported);
        renderLoyaltyActions();
        showToast(`${imported.length} actions imported`, 'success');
    };
    reader.readAsText(file);
    event.target.value = ''; // Reset file input
}

// Audit & Alerts
function renderAudit() {
    const container = document.getElementById('audit-list');
    if (!container) return;
    
    const filter = document.getElementById('audit-severity-filter')?.value || 'all';
    let logs = appData.auditLogs;
    
    if (filter !== 'all') {
        logs = logs.filter(log => log.severity === filter);
    }
    
    if (logs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <div>No audit logs found</div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = logs.map(log => `
        <div class="card" style="margin-bottom: var(--spacing-md);">
            <div style="display: flex; align-items: start; gap: var(--spacing-md);">
                <span class="badge badge-${log.severity}">${log.severity}</span>
                <div style="flex: 1;">
                    <div style="font-weight: var(--font-weight-medium); margin-bottom: var(--spacing-xs);">
                        ${log.type}: ${log.message}
                    </div>
                    <div style="font-size: var(--font-size-sm); color: var(--color-neutral-600);">
                        ${formatDate(log.timestamp)} • ${log.userName}
                    </div>
                    ${log.entityName ? `
                        <div style="margin-top: var(--spacing-sm);">
                            <a href="#" style="color: var(--color-info); text-decoration: none; font-size: var(--font-size-sm);">
                                View ${log.entityType}: ${log.entityName}
                            </a>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `).join('');
}

function renderAuditList(container, logs) {
    if (logs.length === 0) {
        container.innerHTML = '<div class="empty-state">No audit logs</div>';
        return;
    }
    
    container.innerHTML = logs.map(log => `
        <div style="padding: var(--spacing-md); border-bottom: 1px solid var(--color-neutral-200);">
            <div style="display: flex; align-items: center; gap: var(--spacing-sm); margin-bottom: var(--spacing-xs);">
                <span class="badge badge-${log.severity}">${log.severity}</span>
                <span style="font-weight: var(--font-weight-medium);">${log.type}</span>
            </div>
            <div style="font-size: var(--font-size-sm); color: var(--color-neutral-600);">
                ${log.message} • ${formatDate(log.timestamp)}
            </div>
        </div>
    `).join('');
}

// Feature Toggles
function renderAddUser() {
    const container = document.getElementById('add-user-content');
    if (!container) return;
    
    container.innerHTML = `
        <div class="form-group">
            <label class="form-label">Email</label>
            <input type="email" class="form-input" id="new-user-email" placeholder="user@example.com">
        </div>
        <div class="form-group">
            <label class="form-label">Name</label>
            <input type="text" class="form-input" id="new-user-name" placeholder="Full Name">
        </div>
        <div class="form-group">
            <label class="form-label">Role</label>
            <select class="form-input" id="new-user-role">
                <option value="admin">Admin</option>
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
            </select>
        </div>
        <div class="form-group">
            <button class="btn btn-primary" onclick="createUser()">
                Add User
            </button>
        </div>
    `;
}

function createUser() {
    const email = document.getElementById('new-user-email')?.value;
    const name = document.getElementById('new-user-name')?.value;
    const role = document.getElementById('new-user-role')?.value;
    
    if (!email || !name) {
        showToast('Please fill in all required fields', 'warning');
        return;
    }
    
    // In a real app, this would make an API call
    showToast(`User ${name} added successfully`, 'success');
    
    // Clear form
    document.getElementById('new-user-email').value = '';
    document.getElementById('new-user-name').value = '';
    document.getElementById('new-user-role').value = 'admin';
}

function logout() {
    if (confirm('Are you sure you want to log out?')) {
        // In a real app, this would clear session and redirect
        showToast('Logged out successfully', 'success');
        // window.location.href = '/login';
    }
}

function toggleFeature(toggleId, enabled) {
    const toggle = appData.featureToggles.find(t => t.id === toggleId);
    if (toggle) {
        toggle.enabled = enabled;
        showToast(`${toggle.name} ${enabled ? 'enabled' : 'disabled'}`, 'success');
    }
}

function toggleStoreFeature(toggleId, storeId, enabled) {
    const toggle = appData.featureToggles.find(t => t.id === toggleId);
    if (toggle) {
        const store = toggle.stores.find(s => s.id === storeId);
        if (store) {
            store.enabled = enabled;
            showToast(`Store feature ${enabled ? 'enabled' : 'disabled'}`, 'success');
        }
    }
}

// Wizard
function openWizard(type) {
    if (type === 'create-client') {
        currentWizardStep = 1;
        wizardData = {}; // Reset wizard data
        const modal = document.getElementById('create-client-modal');
        modal.classList.add('active');
        renderWizardStep(1);
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
}

function renderWizardStep(step) {
    const content = document.getElementById('client-wizard-content');
    const stepper = document.getElementById('client-wizard-stepper');
    
    // Update stepper
    stepper.querySelectorAll('.stepper-step').forEach((stepEl, idx) => {
        const stepNum = idx + 1;
        stepEl.classList.remove('active', 'completed');
        if (stepNum < step) {
            stepEl.classList.add('completed');
        } else if (stepNum === step) {
            stepEl.classList.add('active');
        }
    });
    
    switch(step) {
        case 1:
            content.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Client Name</label>
                    <input type="text" class="form-input" id="wizard-client-name" placeholder="Enter client name" value="${wizardData.name || ''}">
                </div>
            `;
            break;
        case 2:
            // Auto-generate subdomain and org ID from name if available
            const autoSubdomain = wizardData.name ? wizardData.name.toLowerCase().replace(/\s+/g, '-') + '.example' : '';
            const autoOrgId = wizardData.name ? `TL-${wizardData.name.substring(0, 2).toUpperCase()}-${String(appData.clients.length + 1).padStart(3, '0')}` : '';
            
            content.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Subdomain</label>
                    <input type="text" class="form-input" id="wizard-subdomain" placeholder="earls.example" value="${wizardData.subdomain || autoSubdomain}">
                    <div style="font-size: var(--font-size-xs); color: var(--color-neutral-600); margin-top: var(--spacing-xs);">
                        Auto-generated from client name
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Org ID</label>
                    <input type="text" class="form-input" id="wizard-org-id" placeholder="TL-E-001" value="${wizardData.orgId || autoOrgId}">
                    <div style="font-size: var(--font-size-xs); color: var(--color-neutral-600); margin-top: var(--spacing-xs);">
                        Auto-generated
                    </div>
                </div>
            `;
            break;
        case 3:
            const addedProviders = wizardData.providers || [];
            const availableProviders = ['Oracle Symphony', '7rooms', 'Silverware'];
            const addedProviderNames = addedProviders.map(p => typeof p === 'string' ? p : (p.name || p));
            const remainingProviders = availableProviders.filter(p => !addedProviderNames.includes(p));
            
            content.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Add Service Providers</label>
                    <div style="display: flex; gap: var(--spacing-sm); margin-bottom: var(--spacing-md);">
                        <select class="form-input" id="provider-select" style="flex: 1;">
                            <option value="">Select a provider to add...</option>
                            ${remainingProviders.map(p => `<option value="${p}">${p}</option>`).join('')}
                        </select>
                        <button class="btn btn-primary" onclick="addProviderToWizard()" ${remainingProviders.length === 0 ? 'disabled' : ''}>
                            ➕ Add Provider
                        </button>
                    </div>
                </div>
                <div id="wizard-providers-list" style="margin-top: var(--spacing-lg);">
                    ${addedProviders.length === 0 ? `
                        <div style="text-align: center; padding: var(--spacing-xl); color: var(--color-neutral-500);">
                            <div style="font-size: 48px; margin-bottom: var(--spacing-md);">🔌</div>
                            <div>No providers added yet</div>
                            <div style="font-size: var(--font-size-sm); margin-top: var(--spacing-xs);">Select a provider above and click "Add Provider"</div>
                        </div>
                    ` : addedProviders.map((provider, index) => {
                        const providerName = typeof provider === 'string' ? provider : (provider.name || provider);
                        const apiKey = typeof provider === 'object' ? (provider.apiKey || '') : '';
                        return `
                        <div class="card" style="margin-bottom: var(--spacing-md);" data-provider-index="${index}">
                            <div class="card-header">
                                <div>
                                    <strong>${providerName}</strong>
                                </div>
                                <button class="btn btn-sm btn-danger" onclick="removeProviderFromWizard(${index})">
                                    ✕ Remove
                                </button>
                            </div>
                            <div class="form-group" style="margin-top: var(--spacing-md);">
                                <label class="form-label">API Key</label>
                    <div class="secret-input-wrapper">
                                    <input type="password" 
                                           class="form-input wizard-provider-key" 
                                           data-provider-index="${index}"
                                           placeholder="Enter API key for ${providerName}"
                                           value="${apiKey}">
                        <button class="secret-toggle" onclick="toggleSecret(this)">👁️</button>
                                </div>
                    </div>
                        </div>
                    `;
                    }).join('')}
                </div>
            `;
            break;
        case 4:
            content.innerHTML = `
                <div class="card">
                    <div class="card-header">
                        <h4>Validation Results</h4>
                    </div>
                    <div style="padding: var(--spacing-md);">
                        <div style="display: flex; align-items: center; gap: var(--spacing-sm); margin-bottom: var(--spacing-md);">
                            <span class="badge badge-success">✓</span>
                            <span>Oracle Symphony: Connection successful</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: var(--spacing-sm);">
                            <span class="badge badge-error">✗</span>
                            <span>7rooms: Authentication failed</span>
                        </div>
                    </div>
                </div>
            `;
            break;
        case 5:
            content.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Ingestion Settings</label>
                    <div style="margin-top: var(--spacing-sm);">
                        <label style="display: flex; align-items: center; padding: var(--spacing-sm);">
                            <input type="checkbox" checked style="margin-right: var(--spacing-sm);">
                            Start historical ingestion
                        </label>
                        <label style="display: flex; align-items: center; padding: var(--spacing-sm);">
                            <input type="checkbox" checked style="margin-right: var(--spacing-sm);">
                            Enable streaming ingestion
                        </label>
                    </div>
                </div>
            `;
            break;
    }
}

function wizardNext() {
    // Collect data from current step before moving forward
    collectWizardStepData(currentWizardStep);
    
    if (currentWizardStep < 5) {
        currentWizardStep++;
        renderWizardStep(currentWizardStep);
    } else {
        // Complete wizard - create the client
        createClientFromWizard();
        showToast('Client provisioned successfully', 'success');
        closeModal('create-client-modal');
        // Refresh the clients list
        renderClients();
    }
}

function collectWizardStepData(step) {
    switch(step) {
        case 1:
            const nameInput = document.getElementById('wizard-client-name');
            if (nameInput) wizardData.name = nameInput.value;
            break;
        case 2:
            const subdomainInput = document.getElementById('wizard-subdomain');
            const orgIdInput = document.getElementById('wizard-org-id');
            if (subdomainInput) wizardData.subdomain = subdomainInput.value;
            if (orgIdInput) wizardData.orgId = orgIdInput.value;
            break;
        case 3:
            // Collect providers with their API keys
            const providerInputs = document.querySelectorAll('#client-wizard-content .wizard-provider-key');
            if (wizardData.providers) {
                providerInputs.forEach(input => {
                    const index = parseInt(input.getAttribute('data-provider-index'));
                    if (wizardData.providers[index]) {
                        wizardData.providers[index].apiKey = input.value;
                    }
                });
            }
            break;
    }
}

function createClientFromWizard() {
    // Generate a unique ID
    const clientId = `client-${Date.now()}`;
    
    // Auto-generate subdomain if not provided
    if (!wizardData.subdomain && wizardData.name) {
        wizardData.subdomain = wizardData.name.toLowerCase().replace(/\s+/g, '-') + '.example';
    }
    
    // Auto-generate org ID if not provided
    if (!wizardData.orgId && wizardData.name) {
        const prefix = wizardData.name.substring(0, 2).toUpperCase();
        wizardData.orgId = `TL-${prefix}-${String(appData.clients.length + 1).padStart(3, '0')}`;
    }
    
    // Create the new client
    const newClient = {
        id: clientId,
        name: wizardData.name || 'New Client',
        subdomain: wizardData.subdomain || 'new-client.example',
        orgId: wizardData.orgId || `TL-NC-${String(appData.clients.length + 1).padStart(3, '0')}`,
        locations: 0, // Will be populated automatically from API
        providers: wizardData.providers || [],
        status: 'active',
        ingestionState: {
            historical: 'pending',
            streaming: 'paused'
        }
    };
    
    // Add client to data
    appData.clients.push(newClient);
    
    // Create providers for selected provider types
    if (wizardData.providers && wizardData.providers.length > 0) {
        wizardData.providers.forEach((providerData, index) => {
            // Handle both old format (string) and new format (object with name and apiKey)
            const providerName = typeof providerData === 'string' ? providerData : (providerData.name || providerData);
            const apiKey = typeof providerData === 'object' ? (providerData.apiKey || '') : '';
            
            const providerId = `provider-${Date.now()}-${index}`;
            const provider = {
                id: providerId,
                name: providerName,
                type: providerName,
                description: getProviderDescription(providerName),
                clientId: clientId,
                credentials: {
                    keyId: `${providerName.toLowerCase().replace(/\s+/g, '-')}-key-${Date.now()}`,
                    apiKey: apiKey, // Store the API key
                    lastRotated: new Date().toISOString(),
                    status: apiKey ? 'valid' : 'pending'
                },
                validation: {
                    status: apiKey ? 'valid' : 'pending',
                    lastChecked: new Date().toISOString(),
                    checks: []
                }
            };
            appData.providers.push(provider);
        });
    }
    
    // Create initial ingestion jobs
    if (wizardData.providers && wizardData.providers.length > 0) {
        wizardData.providers.forEach((providerData, index) => {
            const providerName = typeof providerData === 'string' ? providerData : (providerData.name || providerData);
            const jobId = `job-${Date.now()}-${index}`;
            const provider = appData.providers.find(p => p.type === providerName && p.clientId === clientId);
            if (provider) {
                const historicalJob = {
                    id: `${jobId}-historical`,
                    clientId: clientId,
                    clientName: newClient.name,
                    providerId: provider.id,
                    providerName: providerName,
                    type: 'Historical',
                    status: 'Pending',
                    progress: 0,
                    recordsProcessed: 0,
                    totalRecords: 0,
                    eta: null,
                    updatedAt: new Date().toISOString(),
                    error: null,
                    traceId: null
                };
                appData.ingestionJobs.push(historicalJob);
            }
        });
    }
    
    // Reset wizard data
    wizardData = {};
    currentWizardStep = 1;
}

function getProviderDescription(providerType) {
    const descriptions = {
        'Oracle Symphony': 'POS and restaurant management system',
        '7rooms': 'Reservation and guest management platform',
        'Silverware': 'Restaurant POS system'
    };
    return descriptions[providerType] || 'Provider system';
}

function wizardPrevious() {
    // Collect data from current step before going back
    collectWizardStepData(currentWizardStep);
    
    if (currentWizardStep > 1) {
        currentWizardStep--;
        renderWizardStep(currentWizardStep);
    }
}

// Utility Functions
function getStatusBadgeClass(status) {
    const statusLower = status.toLowerCase();
    if (statusLower === 'succeeded' || statusLower === 'active' || statusLower === 'valid') return 'success';
    if (statusLower === 'running' || statusLower === 'pending') return 'info';
    if (statusLower === 'failed' || statusLower === 'invalid') return 'error';
    if (statusLower === 'paused') return 'warning';
    return 'neutral';
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString();
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copied to clipboard', 'success');
    });
}

function toggleSecret(button) {
    const input = button.previousElementSibling;
    if (input.type === 'password') {
        input.type = 'text';
        button.textContent = '🙈';
    } else {
        input.type = 'password';
        button.textContent = '👁️';
    }
}

function toggleAccordion(header) {
    const accordion = header.closest('.accordion');
    accordion.classList.toggle('active');
}

function testConnection(providerId) {
    showToast('Testing connection...', 'info');
    setTimeout(() => {
        showToast('Connection test completed', 'success');
    }, 1500);
}

function retryJob(jobId) {
    const job = appData.ingestionJobs.find(j => j.id === jobId);
    if (job) {
        job.status = 'Running';
        job.error = null;
        // Refresh client logs drawer if open
        const logsDrawer = document.getElementById('client-logs-drawer');
        if (logsDrawer && logsDrawer.classList.contains('active')) {
            viewClientLogs(job.clientId);
        }
        showToast('Job retried', 'success');
    }
}

function pauseJob(jobId) {
    const job = appData.ingestionJobs.find(j => j.id === jobId);
    if (job) {
        job.status = 'Paused';
        // Refresh client logs drawer if open
        const logsDrawer = document.getElementById('client-logs-drawer');
        if (logsDrawer && logsDrawer.classList.contains('active')) {
            viewClientLogs(job.clientId);
        }
        showToast('Job paused', 'info');
    }
}

function resumeJob(jobId) {
    const job = appData.ingestionJobs.find(j => j.id === jobId);
    if (job) {
        job.status = 'Running';
        // Refresh client logs drawer if open
        const logsDrawer = document.getElementById('client-logs-drawer');
        if (logsDrawer && logsDrawer.classList.contains('active')) {
            viewClientLogs(job.clientId);
        }
        showToast('Job resumed', 'success');
    }
}

function viewLocation(locationId) {
    showToast('Location detail view - coming soon', 'info');
}

// Location Management Functions
function addLocation(clientId) {
    const name = prompt('Location Name:');
    if (!name) return;
    
    const address = prompt('Address:', '');
    if (!appData.clientLocations) appData.clientLocations = {};
    if (!appData.clientLocations[clientId]) appData.clientLocations[clientId] = [];
    
    const newLocation = {
        id: `loc-${clientId}-${Date.now()}`,
        name: name,
        address: address || 'Address not provided',
        enabled: true,
        createdAt: new Date().toISOString()
    };
    
    appData.clientLocations[clientId].push(newLocation);
    renderConfigureAccountTab('locations', appData.clients.find(c => c.id === clientId));
    showToast('Location added', 'success');
}

function editLocation(clientId, locationId) {
    if (!appData.clientLocations || !appData.clientLocations[clientId]) return;
    const location = appData.clientLocations[clientId].find(l => l.id === locationId);
    if (!location) return;
    
    const newName = prompt('Location Name:', location.name);
    if (newName === null) return;
    
    const newAddress = prompt('Address:', location.address);
    
    location.name = newName;
    location.address = newAddress || location.address;
    location.updatedAt = new Date().toISOString();
    
    renderConfigureAccountTab('locations', appData.clients.find(c => c.id === clientId));
    showToast('Location updated', 'success');
}

function deleteLocation(clientId, locationId) {
    if (!confirm('Are you sure you want to delete this location?')) return;
    
    if (!appData.clientLocations || !appData.clientLocations[clientId]) return;
    appData.clientLocations[clientId] = appData.clientLocations[clientId].filter(l => l.id !== locationId);
    
    renderConfigureAccountTab('locations', appData.clients.find(c => c.id === clientId));
    showToast('Location deleted', 'success');
}

function toggleLocation(clientId, locationId, enabled) {
    if (!appData.clientLocations || !appData.clientLocations[clientId]) return;
    const location = appData.clientLocations[clientId].find(l => l.id === locationId);
    if (location) {
        location.enabled = enabled;
        // Refresh the view if we're on the client detail page
        const client = appData.clients.find(c => c.id === clientId);
        if (client && currentClientId === clientId) {
            renderClientTab('locations', client);
        }
        showToast(`Location ${enabled ? 'enabled' : 'disabled'}`, 'success');
    }
}

// Location Action Management Functions
function addLocationAction(clientId) {
    if (!appData.locationActions) appData.locationActions = {};
    if (!appData.locationActions[clientId]) appData.locationActions[clientId] = [];
    
    const newAction = {
        id: `action-${clientId}-${Date.now()}`,
        category: 'Monetary',
        itemName: 'New Action',
        cost: 0,
        currency: 'USD',
        smsEligible: false,
        realTime: false,
        perceivedValue: 3,
        requiredRole: 'Server',
        logicRules: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    appData.locationActions[clientId].push(newAction);
    renderConfigureAccountTab('location-actions', appData.clients.find(c => c.id === clientId));
    showToast('Location action added', 'success');
}

function editLocationAction(clientId, actionId) {
    if (!appData.locationActions || !appData.locationActions[clientId]) return;
    const action = appData.locationActions[clientId].find(a => a.id === actionId);
    if (!action) return;
    
    const newName = prompt('Item Name:', action.itemName);
    if (newName !== null) {
        action.itemName = newName;
        action.updatedAt = new Date().toISOString();
        renderConfigureAccountTab('location-actions', appData.clients.find(c => c.id === clientId));
        showToast('Location action updated', 'success');
    }
}

function deleteLocationAction(clientId, actionId) {
    if (!confirm('Are you sure you want to delete this location action?')) return;
    
    if (!appData.locationActions || !appData.locationActions[clientId]) return;
    appData.locationActions[clientId] = appData.locationActions[clientId].filter(a => a.id !== actionId);
    
    renderConfigureAccountTab('location-actions', appData.clients.find(c => c.id === clientId));
    showToast('Location action deleted', 'success');
}

// Budget Management Functions
function updateBudget(clientId, locationId, value) {
    if (!appData.clientBudgets || !appData.clientBudgets[clientId]) return;
    const budget = appData.clientBudgets[clientId].find(b => b.locationId === locationId);
    if (budget) {
        budget.monthlyBudget = parseFloat(value) || 0;
        renderConfigureAccountTab('budget', appData.clients.find(c => c.id === clientId));
        showToast('Budget updated', 'success');
    }
}

function updateLocationBudget(clientId, locationId, value) {
    if (!appData.clientBudgets) appData.clientBudgets = {};
    if (!appData.clientBudgets[clientId]) appData.clientBudgets[clientId] = [];
    
    let budget = appData.clientBudgets[clientId].find(b => b.locationId === locationId);
    if (!budget) {
        budget = { locationId: locationId, monthlyBudget: 0, currentSpent: 0 };
        appData.clientBudgets[clientId].push(budget);
    }
    
    budget.monthlyBudget = parseFloat(value) || 0;
    renderClientTab('locations', appData.clients.find(c => c.id === clientId));
    showToast('Budget updated', 'success');
}

// Client-specific Loyalty Actions Functions
function addClientLoyaltyAction(clientId) {
    if (!appData.clientLoyaltyActions) appData.clientLoyaltyActions = {};
    if (!appData.clientLoyaltyActions[clientId]) appData.clientLoyaltyActions[clientId] = [];
    
    const newAction = {
        id: `action-${clientId}-${Date.now()}`,
        category: 'Monetary',
        itemName: 'New Action',
        cost: 0,
        currency: 'USD',
        smsEligible: false,
        realTime: false,
        perceivedValue: 3,
        requiredRole: 'Server',
        logicRules: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    appData.clientLoyaltyActions[clientId].push(newAction);
    renderClientTab('loyalty-actions', appData.clients.find(c => c.id === clientId));
    showToast('Loyalty action added', 'success');
}

function editClientLoyaltyAction(clientId, actionId) {
    if (!appData.clientLoyaltyActions || !appData.clientLoyaltyActions[clientId]) return;
    const action = appData.clientLoyaltyActions[clientId].find(a => a.id === actionId);
    if (!action) return;
    
    const newName = prompt('Item Name:', action.itemName);
    if (newName !== null) {
        action.itemName = newName;
        action.updatedAt = new Date().toISOString();
        renderClientTab('loyalty-actions', appData.clients.find(c => c.id === clientId));
        showToast('Loyalty action updated', 'success');
    }
}

function deleteClientLoyaltyAction(clientId, actionId) {
    if (!confirm('Are you sure you want to delete this loyalty action?')) return;
    
    if (!appData.clientLoyaltyActions || !appData.clientLoyaltyActions[clientId]) return;
    appData.clientLoyaltyActions[clientId] = appData.clientLoyaltyActions[clientId].filter(a => a.id !== actionId);
    
    renderClientTab('loyalty-actions', appData.clients.find(c => c.id === clientId));
    showToast('Loyalty action deleted', 'success');
}

function exportClientCSV(clientId) {
    if (!appData.clientLoyaltyActions || !appData.clientLoyaltyActions[clientId]) {
        showToast('No actions to export', 'warning');
        return;
    }
    
    const headers = ['Category', 'Item Name', 'Cost', 'SMS Eligible', 'Real-time', 'Value (1-5)', 'Role', 'Logic Rules'];
    const rows = appData.clientLoyaltyActions[clientId].map(action => [
        action.category,
        action.itemName,
        action.cost,
        action.smsEligible ? 'Yes' : 'No',
        action.realTime ? 'Yes' : 'No',
        action.perceivedValue,
        action.requiredRole,
        action.logicRules
    ]);
    
    const csv = [headers, ...rows].map(row => 
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const client = appData.clients.find(c => c.id === clientId);
    a.download = `loyalty-actions-${client ? client.name : clientId}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    showToast('CSV exported successfully', 'success');
}

function importClientCSV(event, clientId) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        
        if (!appData.clientLoyaltyActions) appData.clientLoyaltyActions = {};
        if (!appData.clientLoyaltyActions[clientId]) appData.clientLoyaltyActions[clientId] = [];
        
        const imported = lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.replace(/^"|"$/g, '').trim());
            return {
                id: `action-${clientId}-${Date.now()}-${Math.random()}`,
                category: values[0] || 'Monetary',
                itemName: values[1] || 'Imported Action',
                cost: parseFloat(values[2]) || 0,
                currency: 'USD',
                smsEligible: values[3] === 'Yes',
                realTime: values[4] === 'Yes',
                perceivedValue: parseInt(values[5]) || 3,
                requiredRole: values[6] || 'Server',
                logicRules: values[7] || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
        });
        
        appData.clientLoyaltyActions[clientId].push(...imported);
        renderClientTab('loyalty-actions', appData.clients.find(c => c.id === clientId));
        showToast(`${imported.length} actions imported`, 'success');
    };
    reader.readAsText(file);
    event.target.value = '';
}

function viewBudgetHistory(clientId, locationId) {
    showToast('Budget history view - coming soon', 'info');
}

// Wizard Provider Management
function addProviderToWizard() {
    const select = document.getElementById('provider-select');
    const selectedProvider = select.value;
    
    if (!selectedProvider) {
        showToast('Please select a provider first', 'warning');
        return;
    }
    
    if (!wizardData.providers) {
        wizardData.providers = [];
    }
    
    // Check if provider is already added
    const providerNames = wizardData.providers.map(p => typeof p === 'string' ? p : (p.name || p));
    if (providerNames.includes(selectedProvider)) {
        showToast('This provider is already added', 'warning');
        return;
    }
    
    // Add provider with empty API key
    wizardData.providers.push({
        name: selectedProvider,
        apiKey: ''
    });
    
    // Re-render step 3
    renderWizardStep(3);
    showToast(`${selectedProvider} added`, 'success');
}

function removeProviderFromWizard(index) {
    if (!wizardData.providers || !wizardData.providers[index]) return;
    
    const providerName = typeof wizardData.providers[index] === 'string' 
        ? wizardData.providers[index] 
        : (wizardData.providers[index].name || wizardData.providers[index]);
    
    wizardData.providers.splice(index, 1);
    
    // Re-render step 3
    renderWizardStep(3);
    showToast(`${providerName} removed`, 'info');
}

// Toast Notifications
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="background: none; border: none; cursor: pointer; font-size: var(--font-size-lg);">×</button>
    `;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 5000);
}

// Setup Tabs
function setupTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabContainer = this.closest('.tabs');
            const tabContent = this.closest('.card')?.querySelector('.tab-content');
            
            tabContainer.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

