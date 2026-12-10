targetScope = 'resourceGroup'

// Identity for the 15-minute infrastructure watch (.github/workflows/revision-watch.yml). It can:
//   - read every resource and the Activity Log in the subscription (Reader), to find unapproved resources and
//     changes; Reader cannot read secret values, keys or data;
//   - stop (deactivate) revisions of the two production apps, through a custom role that allows nothing else:
//     it cannot create, change, delete or reactivate anything, move traffic or read secrets;
//   - write its result to the watch data collection rule (Monitoring Metrics Publisher on that rule only).
// It never uses, and is never used by, the production deployment identity.
// Free: user-assigned identities, custom roles, federated credentials and role assignments have no charge.

@description('Name of the identity.')
param identityName string = 'bridgeway-revision-watch'
param location string = resourceGroup().location
param apiAppName string
param webAppName string
@description('Exact GitHub OIDC subject for the revision-watch environment (use the ID-based form if the repository uses one).')
param githubSubject string
@description('Name of the watch data collection rule created by infra/monitoring.bicep (output watchRuleName).')
param watchRuleName string

resource api 'Microsoft.App/containerApps@2025-07-01' existing = { name: apiAppName }
resource web 'Microsoft.App/containerApps@2025-07-01' existing = { name: webAppName }
resource watchRule 'Microsoft.Insights/dataCollectionRules@2023-03-11' existing = { name: watchRuleName }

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

module subscriptionReader 'revision-watch-reader.bicep' = {
  name: 'revision-watch-subscription-reader'
  scope: subscription()
  params: { principalId: watcher.properties.principalId }
}

resource revisionStopper 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(resourceGroup().id, 'bridgeway-revision-stopper')
  properties: {
    roleName: 'BridgeWay revision stopper (${resourceGroup().name})'
    description: 'Read Container Apps and stop (deactivate) their revisions. Nothing else.'
    type: 'CustomRole'
    assignableScopes: [resourceGroup().id]
    permissions: [{
      actions: [
        'Microsoft.App/containerApps/read'
        'Microsoft.App/containerApps/revisions/read'
        'Microsoft.App/containerApps/revisions/deactivate/action'
      ]
      notActions: []
    }]
  }
}

resource apiStop 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(api.id, watcher.id, revisionStopper.id)
  scope: api
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: revisionStopper.id }
}

resource webStop 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(web.id, watcher.id, revisionStopper.id)
  scope: web
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: revisionStopper.id }
}

var metricsPublisherRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '3913510d-42f4-4e42-8a64-420c390055eb')

resource reportWrite 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(watchRule.id, watcher.id, metricsPublisherRole)
  scope: watchRule
  properties: { principalId: watcher.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: metricsPublisherRole }
}

output clientId string = watcher.properties.clientId
output principalId string = watcher.properties.principalId
