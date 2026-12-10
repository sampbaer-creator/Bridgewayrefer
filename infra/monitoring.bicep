targetScope = 'resourceGroup'

// Low-cost monitoring for BridgeWay (West US 2 retail prices checked December 2026):
//   Log Analytics ingestion: first 5 GB per billing account per month free, then $2.30/GB. The daily cap below
//     (0.15 GB/day, about 4.6 GB/month) keeps ingestion inside the free allowance; logs stop for the rest of a
//     day if the cap is reached. 30-day retention is included.
//   Metric alerts: the first 10 monitored time series are free, then $0.10 each per month. This file defines 8
//     (plus 1 when the optional availability test is enabled).
//   Log alert (failed email delivery) at a 15-minute frequency: $0.50 per month, optional (enableFailedEmailLogAlert);
//     the free alternative is the hourly workspace query in .github/workflows/revision-watch.yml.
//   Action group email notifications: the first 1,000 per month are free.
//   Availability web test: only when availabilityUrl is set (paid). Production leaves it empty; the scheduled
//     GitHub revision-watch workflow probes availability at no Azure cost.

param name string
param location string
param environmentName string
param webId string
param apiId string
param cosmosId string
param founderEmail string
param availabilityUrl string = ''
@description('Daily workspace ingestion cap in GB, as a decimal string. 0.15 GB/day stays inside the 5 GB monthly free allowance. This is an ingestion cap, not an Azure budget.')
param dailyQuotaGb string = '0.15'
@description('Azure log alert for exhausted email deliveries ($0.50/month). Set false when the free hourly check in .github/workflows/revision-watch.yml queries the workspace instead.')
param enableFailedEmailLogAlert bool = true
@description('Working-set alert threshold per replica in bytes. Default: 85% of a 0.5 GiB replica.')
param memoryAlertBytes int = 456340275

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' existing = { name: environmentName }
resource workspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${name}-logs'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: json(dailyQuotaGb) }
  }
}

resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: '${name}-diagnostics'
  scope: environment
  properties: {
    workspaceId: workspace.id
    logAnalyticsDestinationType: 'Dedicated'
    logs: [
      { category: 'ContainerAppConsoleLogs', enabled: true }
      { category: 'ContainerAppSystemLogs', enabled: true }
    ]
  }
}

resource alerts 'Microsoft.Insights/actionGroups@2023-01-01' = {
  name: '${name}-alerts'
  location: 'global'
  properties: {
    groupShortName: 'BridgeWay'
    enabled: true
    emailReceivers: [{ name: 'owner', emailAddress: founderEmail, useCommonAlertSchema: true }]
  }
}

// Each rule watches one time series. Keep the total at 10 or fewer to stay inside the free tier.
var metricRules = [
  { name: 'web-5xx', id: webId, ns: 'Microsoft.App/containerApps', metric: 'Requests', agg: 'Total', dim: [{ name: 'statusCodeCategory', operator: 'Include', values: ['5xx'] }], threshold: 3 }
  { name: 'api-5xx', id: apiId, ns: 'Microsoft.App/containerApps', metric: 'Requests', agg: 'Total', dim: [{ name: 'statusCodeCategory', operator: 'Include', values: ['5xx'] }], threshold: 3 }
  { name: 'web-429', id: webId, ns: 'Microsoft.App/containerApps', metric: 'Requests', agg: 'Total', dim: [{ name: 'statusCode', operator: 'Include', values: ['429'] }], threshold: 10 }
  { name: 'cosmos-429', id: cosmosId, ns: 'Microsoft.DocumentDB/databaseAccounts', metric: 'TotalRequests', agg: 'Total', dim: [{ name: 'StatusCode', operator: 'Include', values: ['429'] }], threshold: 5 }
  { name: 'api-restarts', id: apiId, ns: 'Microsoft.App/containerApps', metric: 'RestartCount', agg: 'Maximum', dim: [], threshold: 3 }
  { name: 'web-restarts', id: webId, ns: 'Microsoft.App/containerApps', metric: 'RestartCount', agg: 'Maximum', dim: [], threshold: 3 }
  // Memory exhaustion: a replica near its limit is restarted (OOM) by the platform.
  { name: 'api-memory', id: apiId, ns: 'Microsoft.App/containerApps', metric: 'WorkingSetBytes', agg: 'Maximum', dim: [], threshold: memoryAlertBytes }
  { name: 'web-memory', id: webId, ns: 'Microsoft.App/containerApps', metric: 'WorkingSetBytes', agg: 'Maximum', dim: [], threshold: memoryAlertBytes }
]
resource metrics 'Microsoft.Insights/metricAlerts@2018-03-01' = [for rule in metricRules: {
  name: '${name}-${rule.name}'
  location: 'global'
  properties: {
    enabled: true
    severity: 2
    scopes: [rule.id]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT15M'
    autoMitigate: true
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [{
        name: rule.name
        criterionType: 'StaticThresholdCriterion'
        metricName: rule.metric
        metricNamespace: rule.ns
        timeAggregation: rule.agg
        operator: 'GreaterThanOrEqual'
        threshold: rule.threshold
        dimensions: rule.dim
      }]
    }
    actions: [{ actionGroupId: alerts.id }]
  }
}]

resource failedNotifications 'Microsoft.Insights/scheduledQueryRules@2023-12-01' = if (enableFailedEmailLogAlert) {
  name: '${name}-notification-failure'
  location: location
  kind: 'LogAlert'
  properties: {
    enabled: true
    severity: 2
    scopes: [workspace.id]
    // 15-minute frequency is the $0.50/month tier (5 minutes would be $1.50).
    evaluationFrequency: 'PT15M'
    windowSize: 'PT15M'
    skipQueryValidation: true
    criteria: {
      allOf: [{
        query: 'ContainerAppConsoleLogs | where Log has "BridgeWayNotificationExhausted"'
        timeAggregation: 'Count'
        operator: 'GreaterThan'
        threshold: 0
        failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 }
      }]
    }
    actions: { actionGroups: [alerts.id] }
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = if (!empty(availabilityUrl)) {
  name: '${name}-availability'
  location: location
  kind: 'web'
  properties: { Application_Type: 'web', WorkspaceResourceId: workspace.id }
}

resource availability 'Microsoft.Insights/webtests@2022-06-15' = if (!empty(availabilityUrl)) {
  name: '${name}-health'
  location: location
  kind: 'standard'
  tags: { 'hidden-link:${insights!.id}': 'Resource' }
  properties: {
    SyntheticMonitorId: '${name}-health'
    Name: '${name}-health'
    Enabled: true
    Frequency: 900
    Timeout: 30
    Kind: 'standard'
    RetryEnabled: true
    Locations: [{ Id: 'us-ca-sjc-azr' }, { Id: 'us-va-ash-azr' }, { Id: 'us-il-ch1-azr' }]
    Request: { RequestUrl: availabilityUrl, HttpVerb: 'GET' }
    ValidationRules: { ExpectedHttpStatusCode: 200, SSLCheck: true }
  }
}

resource availabilityAlert 'Microsoft.Insights/metricAlerts@2018-03-01' = if (!empty(availabilityUrl)) {
  name: '${name}-availability-failure'
  location: 'global'
  properties: {
    enabled: true
    severity: 1
    scopes: [availability!.id, insights!.id]
    evaluationFrequency: 'PT5M'
    windowSize: 'PT30M'
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.WebtestLocationAvailabilityCriteria'
      webTestId: availability!.id
      componentId: insights!.id
      failedLocationCount: 2
    }
    actions: [{ actionGroupId: alerts.id }]
  }
}

output workspaceCustomerId string = workspace.properties.customerId
