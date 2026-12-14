targetScope = 'resourceGroup'

// Low-cost monitoring for BridgeWay (West US 2 retail prices checked December 2026):
//   Log Analytics ingestion: first 5 GB per billing account per month free, then $2.30/GB. The daily cap below
//     (0.15 GB/day, about 4.6 GB/month) keeps ingestion inside the free allowance; logs stop for the rest of a
//     day if the cap is reached. 30-day retention is included.
//   Metric alerts: the first 10 monitored time series are free, then $0.10 each per month. This file defines 8
//     (plus 1 when the optional availability test is enabled).
//   One log alert at a 15-minute frequency: $0.50 per month (enableOperationsLogAlert). It emails the owner when an
//     email notification fails every delivery attempt, when the 30-minute infrastructure watch reports a failure or
//     stops an abandoned revision, and when the watch has not reported for 6 hours (GitHub runs scheduled jobs late).
//   Data collection rule and custom table for the watch results: no charge; the few kilobytes a day they ingest are
//     part of the free 5 GB.
//   Action group email notifications: the first 1,000 per month are free.
//   Availability web test: only when availabilityUrl is set (paid). Production leaves it empty; the scheduled
//     GitHub infrastructure watch probes availability at no Azure cost.
//   Watch scheduler (Consumption logic app): only when watchDispatchToken is set. It starts the GitHub watch every
//     30 minutes because GitHub's own schedule skips runs under load. About 1,500 runs a month of one built-in
//     trigger and one built-in HTTP action, inside the free monthly built-in executions of the Consumption plan.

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
@description('The operations log alert ($0.50/month): failed email deliveries, infrastructure watch problems and a silent watch.')
param enableOperationsLogAlert bool = true
@description('Working-set alert threshold per replica in bytes. Default: 85% of a 0.5 GiB replica.')
param memoryAlertBytes int = 456340275
@secure()
@description('Fine-grained GitHub token for the repository below with only "Actions: read and write". When set, a logic app starts the infrastructure watch every 30 minutes. Leave empty to rely on the GitHub schedule alone.')
param watchDispatchToken string = ''
@description('Repository (owner/name) whose infrastructure watch the scheduler starts.')
param watchRepository string = 'sampbaer-creator/Bridgewayrefer'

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
  { name: 'cosmos-429', id: cosmosId, ns: 'Microsoft.DocumentDB/databaseAccounts', metric: 'TotalRequests', agg: 'Count', dim: [{ name: 'StatusCode', operator: 'Include', values: ['429'] }], threshold: 5 }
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
    autoMitigate: false
    muteActionsDuration: 'PT24H'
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

// Results of the 30-minute infrastructure watch (.github/workflows/revision-watch.yml, scripts/watch-report.sh).
var watchColumns = [
  { name: 'TimeGenerated', type: 'datetime' }
  { name: 'Status', type: 'string' }
  { name: 'Detail', type: 'string' }
  { name: 'RunUrl', type: 'string' }
]
resource watchTable 'Microsoft.OperationalInsights/workspaces/tables@2022-10-01' = {
  parent: workspace
  name: 'BridgeWayWatch_CL'
  properties: {
    plan: 'Analytics'
    retentionInDays: 30
    schema: { name: 'BridgeWayWatch_CL', columns: watchColumns }
  }
}

resource watchRule 'Microsoft.Insights/dataCollectionRules@2023-03-11' = {
  name: '${name}-watch'
  location: location
  kind: 'Direct'
  properties: {
    streamDeclarations: { 'Custom-BridgeWayWatch': { columns: watchColumns } }
    destinations: { logAnalytics: [{ workspaceResourceId: workspace.id, name: 'workspace' }] }
    dataFlows: [{ streams: ['Custom-BridgeWayWatch'], destinations: ['workspace'], transformKql: 'source', outputStream: 'Custom-BridgeWayWatch_CL' }]
  }
  dependsOn: [watchTable]
}

// One rule, one time series: the $0.50/month 15-minute tier (5 minutes would be $1.50). The console log table only
// exists once the environment has sent logs, so it is read through a fuzzy union.
var operationsQuery = '''
let emails = union isfuzzy=true (datatable(Detail: string)[]), (ContainerAppConsoleLogs | where TimeGenerated > ago(20m) and Log has "BridgeWayNotificationExhausted" | project Detail = "An email notification failed every delivery attempt (check the referral alerts in the staff dashboard)");
let watch = BridgeWayWatch_CL | where TimeGenerated > ago(20m) and Status in ("failed", "remediated") | project Detail = strcat("Infrastructure watch ", Status, ": ", Detail, " ", RunUrl);
let silent = BridgeWayWatch_CL | where TimeGenerated > ago(6h) | summarize Reports = count() | where Reports == 0 | project Detail = "The infrastructure watch has not reported for 6 hours (GitHub workflow disabled, failing to sign in, or GitHub unavailable)";
union emails, watch, silent
'''
resource operationsAlert 'Microsoft.Insights/scheduledQueryRules@2023-12-01' = if (enableOperationsLogAlert) {
  name: '${name}-operations'
  location: location
  kind: 'LogAlert'
  properties: {
    displayName: 'BridgeWay operations: failed email delivery, infrastructure watch problem or silent watch'
    description: 'Open the alert and select View query results to see which condition fired. Watch details are in the BridgeWayWatch_CL table.'
    enabled: true
    severity: 2
    scopes: [workspace.id]
    evaluationFrequency: 'PT15M'
    windowSize: 'PT6H'
    autoMitigate: false
    muteActionsDuration: 'PT24H'
    skipQueryValidation: true
    criteria: {
      allOf: [{
        query: operationsQuery
        timeAggregation: 'Count'
        operator: 'GreaterThan'
        threshold: 0
        failingPeriods: { numberOfEvaluationPeriods: 1, minFailingPeriodsToAlert: 1 }
      }]
    }
    actions: { actionGroups: [alerts.id] }
  }
  dependsOn: [watchTable]
}

// GitHub runs scheduled workflows on a best-effort basis and skips many of this repository's slots, which raised the
// silent-watch alert. Azure starts the watch at :11 and :41 instead (the GitHub schedule stays as a backup; the
// watch's concurrency group keeps runs from overlapping). The first run of every third hour also probes the public
// site, as the GitHub schedule does. If the token expires or is revoked, runs fail here and the silent-watch alert
// still fires.
resource watchScheduler 'Microsoft.Logic/workflows@2019-05-01' = if (!empty(watchDispatchToken)) {
  name: '${name}-watch-scheduler'
  location: location
  properties: {
    state: 'Enabled'
    parameters: { githubToken: { value: watchDispatchToken } }
    definition: {
      '$schema': 'https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#'
      contentVersion: '1.0.0.0'
      parameters: { githubToken: { type: 'securestring' } }
      triggers: {
        everyHalfHour: {
          type: 'Recurrence'
          recurrence: {
            frequency: 'Day'
            interval: 1
            schedule: { hours: range(0, 24), minutes: [11, 41] }
          }
        }
      }
      actions: {
        startWatch: {
          type: 'Http'
          inputs: {
            method: 'POST'
            uri: 'https://api.github.com/repos/${watchRepository}/actions/workflows/revision-watch.yml/dispatches'
            headers: {
              Accept: 'application/vnd.github+json'
              'X-GitHub-Api-Version': '2022-11-28'
              'User-Agent': 'bridgeway-watch-scheduler'
              Authorization: 'Bearer @{parameters(\'githubToken\')}'
            }
            body: {
              ref: 'main'
              inputs: {
                probe: '@{if(and(equals(mod(int(formatDateTime(utcNow(), \'HH\')), 3), 0), less(int(formatDateTime(utcNow(), \'mm\')), 30)), \'true\', \'false\')}'
              }
            }
            retryPolicy: { type: 'fixed', count: 3, interval: 'PT1M' }
          }
          runtimeConfiguration: { secureData: { properties: ['inputs'] } }
        }
      }
      outputs: {}
    }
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
output watchRuleName string = watchRule.name
output watchIngestionEndpoint string = watchRule.properties.endpoints.logsIngestion
output watchRuleImmutableId string = watchRule.properties.immutableId
output actionGroupId string = alerts.id
