targetScope = 'resourceGroup'

// Read-only identity for .github/workflows/revision-watch.yml. It can read the two production Container Apps
// and their revisions (and, optionally, query one Log Analytics workspace) and nothing else: no writes, no secrets.
// Free: user-assigned identities, federated credentials and role assignments have no charge.

@description('Name of the new identity. Existing identities are not modified.')
param identityName string = 'bridgeway-revision-watch'
param location string = resourceGroup().location
param apiAppName string
param webAppName string
@description('Exact GitHub OIDC subject for the revision-watch environment, e.g. repo:<owner>/<repo>:environment:revision-watch (use the ID-based form if the repository uses one).')
param githubSubject string
@description('Optional Log Analytics workspace (same resource group) the watch may query for failed email deliveries. Leave empty to skip.')
param logAnalyticsWorkspaceName string = ''

resource api 'Microsoft.App/containerApps@2025-07-01' existing = { name: apiAppName }
resource web 'Microsoft.App/containerApps@2025-07-01' existing = { name: webAppName }

resource watcher 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: identityName
  location: location
}

resource federation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  name: 'github-revision-watch'
  parent: watcher
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: githubSubject
    audiences: ['api://AzureADTokenExchange']
  }
}

var readerRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'acdd72a7-3385-48ef-bd42-f606fba81ae7')

resource apiRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(api.id, watcher.id, readerRole)
  scope: api
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: readerRole }
}

resource webRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(web.id, watcher.id, readerRole)
  scope: web
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: readerRole }
}

resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' existing = if (!empty(logAnalyticsWorkspaceName)) {
  name: logAnalyticsWorkspaceName
}

var logAnalyticsReaderRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '73c42c96-874c-492b-b04d-ab87d138a893')

resource workspaceRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(logAnalyticsWorkspaceName)) {
  name: guid(resourceGroup().id, logAnalyticsWorkspaceName, watcher.id, logAnalyticsReaderRole)
  scope: workspace
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: logAnalyticsReaderRole }
}

output clientId string = watcher.properties.clientId
