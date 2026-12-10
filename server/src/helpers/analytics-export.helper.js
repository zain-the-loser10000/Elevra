/**
 * @file analytics-export.helper.js
 * @module helpers/analyticsExportHelper
 * @description Flattens stored analytics snapshots into CSV rows.
 */

/** Per type: the snapshot key to read, then [section, label, path] rows. A path ending in [] expands a list. */
const SPECS = {
  JOURNALS: {
    key: 'journals',
    rows: [
      [
        'Emotional Trajectory',
        'Dominant State',
        'emotionalTrajectory.dominantState',
      ],
      [
        'Emotional Trajectory',
        'Trend Direction',
        'emotionalTrajectory.trendDirection',
      ],
      [
        'Emotional Trajectory',
        'Mental Clarity Insight',
        'emotionalTrajectory.mentalClarityInsight',
      ],
      [
        'Psychological Bottlenecks',
        'Core Issue',
        'psychologicalBottlenecks[].coreIssue',
      ],
      [
        'Psychological Bottlenecks',
        'Evidence',
        'psychologicalBottlenecks[].evidenceSummary',
      ],
      [
        'Psychological Bottlenecks',
        'Coaching Adjustment',
        'psychologicalBottlenecks[].coachingAdjustment',
      ],
      ['Weekly Syntheses', 'Week', 'weeklyReviewSyntheses[].weekRange'],
      [
        'Weekly Syntheses',
        'Macro Win',
        'weeklyReviewSyntheses[].macroWinInsight',
      ],
      [
        'Weekly Syntheses',
        'Growth Takeaway',
        'weeklyReviewSyntheses[].growthTakeaway',
      ],
      ['Mindfulness Action Steps', 'Action Item', 'mindfulnessActionItems[]'],
      ['Summary', 'Overall Insight', 'overallInsight'],
    ],
  },
  GOALS: {
    key: 'goals',
    rows: [
      [
        'Predictive Metrics',
        'Success Score (%)',
        'predictiveSuccessScore.scorePercentage',
      ],
      [
        'Predictive Metrics',
        'Confidence Interval',
        'predictiveSuccessScore.confidenceInterval',
      ],
      [
        'Predictive Metrics',
        'Score Rationale',
        'predictiveSuccessScore.predictiveRationale',
      ],
      [
        'Goal Performance Blocks',
        'Friction Factor',
        'behavioralBottlenecks[].frictionFactor',
      ],
      [
        'Goal Performance Blocks',
        'Impact Level',
        'behavioralBottlenecks[].impactLevel',
      ],
      [
        'Goal Performance Blocks',
        'Actionable Fix',
        'behavioralBottlenecks[].actionableFix',
      ],
      ['Momentum', 'Trajectory', 'momentumTrendAnalysis.trajectory'],
      [
        'Momentum',
        'Velocity Description',
        'momentumTrendAnalysis.velocityDescription',
      ],
      [
        'Schedule Adjustments',
        'Goal',
        'adaptiveScheduleOptimizations[].goalTitle',
      ],
      [
        'Schedule Adjustments',
        'Proposed Shift',
        'adaptiveScheduleOptimizations[].proposedAdjustment',
      ],
      ['Lagging Categories', 'Category', 'underPerformingSectors[]'],
      ['Summary', 'Overall Insight', 'overallInsight'],
    ],
  },
  TODOS: {
    key: 'todos',
    rows: [
      ['Telemetry', 'Completion Rate (%)', 'telemetrySummary.completionRate'],
      [
        'Telemetry',
        'Average Rollovers',
        'telemetrySummary.averageRolloverDrift',
      ],
      ['Telemetry', 'Execution Velocity', 'telemetrySummary.executionVelocity'],
      ['Telemetry', 'Velocity Insight', 'telemetrySummary.velocityInsight'],
      [
        'Workload Balance',
        'Allocation Ratio',
        'typeBalanceAnalysis.allocationRatio',
      ],
      [
        'Workload Balance',
        'Strategic Insight',
        'typeBalanceAnalysis.strategicInsight',
      ],
      [
        'Workload Balance',
        'Recommended Shift',
        'typeBalanceAnalysis.recommendedShift',
      ],
      [
        'Rollover Bottlenecks',
        'Task',
        'rolloverFatigueBottlenecks[].taskTitleSnippet',
      ],
      [
        'Rollover Bottlenecks',
        'Rollovers',
        'rolloverFatigueBottlenecks[].accumulatedRollovers',
      ],
      [
        'Rollover Bottlenecks',
        'Diagnosis',
        'rolloverFatigueBottlenecks[].frictionDiagnosis',
      ],
      [
        'Operational Directives',
        'Directive',
        'actionableOperationalDirectives[]',
      ],
      ['Summary', 'Overall Insight', 'overallInsight'],
    ],
  },
  HABITS: {
    key: 'habits',
    rows: [
      [
        'Adherence',
        'Macro Adherence Rate (%)',
        'globalAdherenceOverview.macroAdherenceRate',
      ],
      [
        'Adherence',
        'Consistency Rating',
        'globalAdherenceOverview.consistencyRating',
      ],
      [
        'Adherence',
        'Behavioral Drivers',
        'globalAdherenceOverview.behavioralDrivers',
      ],
      ['Triad Friction', 'Habit', 'triadExecutionFriction[].habitTitle'],
      [
        'Triad Friction',
        'Failing Vector',
        'triadExecutionFriction[].failingVector',
      ],
      [
        'Triad Friction',
        'Friction Trigger',
        'triadExecutionFriction[].identifiedFrictionTrigger',
      ],
      [
        'Triad Friction',
        'Micro Action',
        'triadExecutionFriction[].microActionCorrection',
      ],
      [
        'Streak Resilience',
        'Trajectory',
        'streakResilienceMatrix.streakTrajectory',
      ],
      [
        'Streak Resilience',
        'Relapse Risk',
        'streakResilienceMatrix.relapseVulnerabilityRisk',
      ],
      [
        'Streak Resilience',
        'Most Vulnerable Habit',
        'streakResilienceMatrix.mostVulnerableHabit',
      ],
      [
        'Psychological Drivers',
        'Positive Drivers',
        'psychologicalAdherenceDrivers.positiveDrivers',
      ],
      [
        'Psychological Drivers',
        'Friction Sources',
        'psychologicalAdherenceDrivers.frictionSources',
      ],
      [
        'Psychological Drivers',
        'Motivation Profile',
        'psychologicalAdherenceDrivers.motivationProfile',
      ],
      ['Coaching', 'Directive', 'coachingDirectives[]'],
      ['Summary', 'Overall Insight', 'overallInsight'],
    ],
  },
};

/** Quotes a cell and neutralizes spreadsheet formulas (=, +, -, @) in AI text. */
const cell = (value) => {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

const read = (data, path) => {
  const [head, ...rest] = path.split('.');
  return rest.length ? read(data?.[head], rest.join('.')) : data?.[head];
};

/** Values for a path; list paths (`items[].field` / `items[]`) give one value per item. */
const values = (data, path) => {
  const [listPath, field] = path.split('[]');
  if (field === undefined) {
    const value = read(data, path);
    return value === undefined || value === null ? [] : [value];
  }
  const list = read(data, listPath);
  if (!Array.isArray(list)) return [];
  return list.map((item) => (field ? item?.[field.slice(1)] : item));
};

/**
 * @param {Array<{analyticsType: string, computedAt: Date, data: object}>} records
 * @param {string} rangeMode
 * @returns {string} CSV text
 */
exports.toCsv = (records, rangeMode) => {
  const lines = ['Type,Horizon,Computed At,Section,Metric,Insight'];
  for (const record of records) {
    const spec = SPECS[record.analyticsType];
    if (!spec) continue;
    const payload = record.data?.[spec.key];
    const prefix = [
      record.analyticsType,
      rangeMode,
      record.computedAt.toISOString(),
    ];
    for (const [section, label, path] of spec.rows) {
      values(payload, path).forEach((value, i, all) => {
        const metric = all.length > 1 ? `${label} #${i + 1}` : label;
        lines.push([...prefix, section, metric, value].map(cell).join(','));
      });
    }
  }
  return `${lines.join('\n')}\n`;
};
