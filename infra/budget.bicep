targetScope = 'subscription'

// Monthly cost budgets and a daily cost anomaly alert for the whole subscription (Cost Management budgets,
// anomaly alerts and their emails are free).
//
// Azure allows at most five alert thresholds per budget, so actual and forecasted alerts use two budgets with
// the same amount:
//   <name>-actual    actual spend reaches 25%, 50%, 75%, 90% and 100% of the amount
//   <name>-forecast  Azure forecasts month-end spend above 90%, 100% and 125% of the amount
//
// Budgets compare Cost Management cost, which EXCLUDES sales tax: the invoice total is this cost plus tax. When
// the goal is an invoice total, read the 90% alerts as the warning that the total is at risk. Cost data reaches
// Cost Management with a delay of up to about a day, so alerts are not real time.
//
// Budgets only alert; they never stop or limit resources.

@description('Budget name prefix.')
param budgetName string = 'bridgeway-monthly'
@description('Monthly budget amount in the billing currency (USD), before tax.')
param amount int = 20
@description('First day of the first budgeted month, yyyy-MM-01.')
param startDate string = '2026-12-01'
@description('Addresses that receive the alerts. Pass at deployment time; do not commit addresses to this public repository.')
@minLength(1)
param contactEmails array

var actualThresholds = [25, 50, 75, 90, 100]
var forecastThresholds = [90, 100, 125]

resource actual 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: '${budgetName}-actual'
  properties: {
    category: 'Cost'
    amount: amount
    timeGrain: 'Monthly'
    timePeriod: { startDate: startDate }
    notifications: toObject(actualThresholds, t => 'actual-${t}', t => {
      enabled: true
      operator: 'GreaterThanOrEqualTo'
      threshold: t
      thresholdType: 'Actual'
      contactEmails: contactEmails
    })
  }
}

resource forecast 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: '${budgetName}-forecast'
  properties: {
    category: 'Cost'
    amount: amount
    timeGrain: 'Monthly'
    timePeriod: { startDate: startDate }
    notifications: toObject(forecastThresholds, t => 'forecast-${t}', t => {
      enabled: true
      operator: 'GreaterThan'
      threshold: t
      thresholdType: 'Forecasted'
      contactEmails: contactEmails
    })
  }
}

// Daily cost anomaly alert (free): Cost Management emails when a day's spend is unusual for this subscription,
// including a sudden rise like November 2026's, typically within a day. It runs for one year from deployment;
// redeploy this file to renew it.
@description('First day of the anomaly alert schedule (yyyy-MM-dd); defaults to today.')
param anomalyStartDate string = utcNow('yyyy-MM-dd')

resource anomaly 'Microsoft.CostManagement/scheduledActions@2023-11-01' = {
  name: '${budgetName}-anomaly'
  kind: 'InsightAlert'
  properties: {
    displayName: 'BridgeWay daily cost anomaly'
    status: 'Enabled'
    viewId: '${subscription().id}/providers/Microsoft.CostManagement/views/ms:DailyAnomalyByResourceGroup'
    notificationEmail: contactEmails[0]
    notification: {
      to: contactEmails
      subject: 'BridgeWay Azure cost anomaly detected'
    }
    schedule: {
      frequency: 'Daily'
      startDate: '${anomalyStartDate}T00:00:00Z'
      endDate: dateTimeAdd('${anomalyStartDate}T00:00:00Z', 'P1Y')
    }
  }
}
