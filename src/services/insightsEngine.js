/**
 * Insights Engine — AI-ready recommendation layer.
 *
 * Today: rule-based provider (`rules`).
 * Tomorrow: swap `provider: 'openai'` (or any model) without changing
 * dashboard UI or DB shape. Every provider MUST return:
 *   { provider, generatedAt, recommendations: Recommendation[] }
 *
 * Recommendation shape:
 *   {
 *     id, severity: 'info'|'warning'|'high',
 *     icon, title, body, actionLabel?, actionId?,
 *     score (priority 0-100)
 *   }
 */

const SEVERITY_WEIGHT = { high: 100, warning: 70, info: 40 }

const fmtPct = (n) => `${Math.round(n * 10) / 10}%`

/**
 * @param {object} ctx
 * @param {object} ctx.property
 * @param {object} ctx.stats - { totalViews, uniqueViewers, saves, questions, conversations, offers, closedDeals? }
 * @param {object} [ctx.benchmarks] - marketplace averages
 * @param {object} [ctx.buyers] - enriched buyer list for behavior rules
 * @param {object} [ctx.meta] - listing admin meta
 */
export function runRuleEngine(ctx = {}) {
  const property = ctx.property || {}
  const s = ctx.stats || {}
  const b = ctx.benchmarks || {}
  const buyers = ctx.buyers || []
  const meta = ctx.meta || {}

  const views = Number(s.totalViews || 0)
  const unique = Number(s.uniqueViewers || 0)
  const saves = Number(s.saves || 0)
  const messages = Number(s.conversations ?? s.questions ?? 0)
  const offers = Number(s.offers || 0)
  const closed = Number(s.closedDeals || 0)
  const matches = Number(s.matches ?? Math.round(saves * 0.45) ?? 0)
  const avgTimeSec = Number(s.avgTimeSec || 0)
  const scrollDepth = Number(s.scrollDepth || 0)
  const photoEngagement = Number(s.photoEngagement || 0) // 0-1
  const ageDays = property.createdAt
    ? Math.max(0, (Date.now() - new Date(property.createdAt).getTime()) / 86400000)
    : 0
  const daysSinceUpdate = property.updatedAt
    ? Math.max(0, (Date.now() - new Date(property.updatedAt).getTime()) / 86400000)
    : ageDays

  const msgRate = views > 0 ? messages / views : 0
  const offerRate = views > 0 ? offers / views : 0
  const conversion = views > 0 ? (offers + messages) / views : 0

  const avgViews = Number(b.avgViews || Math.max(80, views * 0.67))
  const trafficDelta = avgViews > 0 ? (views - avgViews) / avgViews : 0

  const photoCount = Array.isArray(property.images) ? property.images.length : 0
  const hasVideo = Boolean(property.videoUrl || property.hasVideo)
  const hasRehab = property.rehab != null
  const hasArv = property.arv != null
  const hasRent = property.rent != null

  const recs = []
  const push = (rec) => recs.push({ ...rec, score: (SEVERITY_WEIGHT[rec.severity] || 40) + (rec.boost || 0) })

  // --- Traffic & Conversion ---
  if (views >= 500 && msgRate < 0.01 && offerRate < 0.01) {
    push({
      id: 'high-traffic-low-conversion',
      severity: 'high',
      icon: '⚠️',
      title: 'High traffic but low conversion',
      body: 'Consider improving your photos, description or pricing.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
      boost: 20,
    })
  } else if (views >= 100 && conversion < 0.02) {
    push({
      id: 'low-conversion',
      severity: 'warning',
      icon: '📉',
      title: 'Conversion is below target',
      body: `Only ${fmtPct(conversion * 100)} of viewers message or offer. Review first-screen content.`,
      actionLabel: 'Edit Listing',
      actionId: 'edit',
      boost: 10,
    })
  }

  if (trafficDelta >= 0.2) {
    push({
      id: 'above-avg-traffic',
      severity: 'info',
      icon: '🚀',
      title: `Receives ${fmtPct(trafficDelta * 100)} more traffic than similar listings`,
      body: 'This listing is performing above average for visibility.',
      actionLabel: 'Share Report',
      actionId: 'share',
    })
  }

  if (views > 30 && avgTimeSec > 0 && avgTimeSec < 20) {
    push({
      id: 'quick-bounce',
      severity: 'warning',
      icon: '⏱️',
      title: 'Buyers leave this listing very quickly',
      body: 'Consider improving your first image or title.',
      actionLabel: 'Replace Cover Photo',
      actionId: 'edit',
      boost: 12,
    })
  }

  if (views > 40 && photoEngagement > 0 && photoEngagement < 0.25) {
    push({
      id: 'low-photo-engagement',
      severity: 'warning',
      icon: '📷',
      title: 'Buyers spend little time viewing photos',
      body: 'Consider replacing the cover image or adding better photos.',
      actionLabel: 'Edit Photos',
      actionId: 'edit',
      boost: 8,
    })
  }

  if (views > 40 && scrollDepth > 0 && scrollDepth < 40) {
    push({
      id: 'low-scroll',
      severity: 'warning',
      icon: '📜',
      title: "Most buyers don't reach property details",
      body: 'Consider improving the first screen above the fold.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  // --- Listing performance ---
  if (ageDays >= 7 && views < 40 && !meta.featured) {
    push({
      id: 'feature-low-traffic',
      severity: 'high',
      icon: '⭐',
      title: 'Feature this listing to increase exposure',
      body: 'Online 7+ days with low traffic. Featuring can boost visibility.',
      actionLabel: 'Feature Listing',
      actionId: 'feature',
      boost: 18,
    })
  }

  if (Number(b.viewsWowDelta) <= -0.3) {
    push({
      id: 'traffic-drop',
      severity: 'warning',
      icon: '📉',
      title: 'Traffic has decreased significantly this week',
      body: `Down about ${fmtPct(Math.abs(b.viewsWowDelta) * 100)} vs last week.`,
      actionLabel: 'Feature Listing',
      actionId: 'feature',
      boost: 10,
    })
  }

  if (daysSinceUpdate >= 30) {
    push({
      id: 'stale-listing',
      severity: 'info',
      icon: '🔄',
      title: 'Refresh your listing to improve visibility',
      body: 'This listing has not been updated in 30+ days.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  // --- Buy Box ---
  if (matches >= 8 && messages < 2) {
    push({
      id: 'buybox-email-blast',
      severity: 'high',
      icon: '🎯',
      title: 'This property matches many buyers',
      body: 'Send an Email Blast to matched Buy Boxes.',
      actionLabel: 'Send Email Blast',
      actionId: 'email_blast',
      boost: 16,
    })
  }

  if (matches >= 10 && offers === 0) {
    push({
      id: 'buybox-sms-blast',
      severity: 'warning',
      icon: '📱',
      title: 'Strong buyer demand detected',
      body: 'Many Buy Box matches but no offers yet. Consider an SMS Blast.',
      actionLabel: 'Send SMS Blast',
      actionId: 'sms_blast',
      boost: 12,
    })
  }

  // --- Pricing / offers ---
  if (views >= 150 && offers === 0) {
    push({
      id: 'no-offers',
      severity: 'warning',
      icon: '💰',
      title: 'High interest but no offers received',
      body: 'Consider improving pricing or adding more deal details.',
      actionLabel: 'Lower Price',
      actionId: 'price',
      boost: 9,
    })
  }

  if (offers >= 3) {
    push({
      id: 'strong-competition',
      severity: 'info',
      icon: '🏆',
      title: 'This listing is receiving strong buyer competition',
      body: `${offers} offers / inquiries recorded.`,
      actionLabel: 'Notify Seller',
      actionId: 'notify_seller',
    })
  }

  // --- Media ---
  if (photoCount > 0 && photoCount < 8) {
    push({
      id: 'few-photos',
      severity: 'info',
      icon: '🖼️',
      title: 'Listings with more photos perform better',
      body: `Only ${photoCount} photos uploaded. Aim for 8+.`,
      actionLabel: 'Edit Photos',
      actionId: 'edit',
    })
  }

  if (!hasVideo && views > 20) {
    push({
      id: 'add-video',
      severity: 'info',
      icon: '🎥',
      title: 'Add a video walkthrough',
      body: 'Video increases engagement for investor listings.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  if (!hasRehab) {
    push({
      id: 'missing-rehab',
      severity: 'info',
      icon: '🛠️',
      title: 'Add a rehab estimate',
      body: 'Helps investors evaluate the deal faster.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  if (!hasArv) {
    push({
      id: 'missing-arv',
      severity: 'info',
      icon: '📊',
      title: 'Missing ARV reduces investor confidence',
      body: 'Add an After Repair Value estimate.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  if (!hasRent) {
    push({
      id: 'missing-rent',
      severity: 'info',
      icon: '🏠',
      title: 'Consider adding rental projections',
      body: 'Rental estimates help buy-and-hold investors.',
      actionLabel: 'Edit Listing',
      actionId: 'edit',
    })
  }

  // --- Buyer behavior ---
  const repeat = buyers.filter((x) => (x.viewCount || 0) >= 3)
  if (repeat.length >= 1) {
    push({
      id: 'repeat-viewer',
      severity: 'info',
      icon: '🔁',
      title: 'One buyer has viewed this listing multiple times',
      body: `${repeat[0].name || 'A buyer'} returned ${repeat[0].viewCount} times — high intent.`,
      actionLabel: 'Contact High-Intent Buyers',
      actionId: 'contact_hot',
      boost: 14,
    })
  }

  const savedNoMsg = buyers.filter((x) => x.saved && !x.messaged && !x.offered)
  if (savedNoMsg.length >= 1) {
    push({
      id: 'saved-no-contact',
      severity: 'warning',
      icon: '❤️',
      title: 'A buyer saved this property but hasn\'t contacted you yet',
      body: 'Follow up while interest is fresh.',
      actionLabel: 'Notify Seller',
      actionId: 'notify_seller',
      boost: 11,
    })
  }

  const vips = buyers.filter((x) => x.buyerType === 'VIP Buyer' || x.leadTag === 'Hot')
  if (vips.length >= 2) {
    push({
      id: 'vip-interest',
      severity: 'high',
      icon: '🔥',
      title: 'Several VIP / hot buyers viewed this listing',
      body: `${vips.length} high-intent buyers detected.`,
      actionLabel: 'Contact High-Intent Buyers',
      actionId: 'contact_hot',
      boost: 15,
    })
  }

  if (closed > 0) {
    push({
      id: 'closed-deals',
      severity: 'info',
      icon: '✅',
      title: `${closed} closed deal signal(s)`,
      body: 'Track post-close feedback for this listing.',
    })
  }

  const sorted = recs.sort((a, b) => b.score - a.score).slice(0, 5)

  return {
    provider: 'rules',
    generatedAt: new Date().toISOString(),
    funnel: {
      views,
      unique,
      saved: saves,
      messages,
      offers,
      closed,
      matches,
      conversionRate: conversion,
      avgTimeSec,
    },
    recommendations: sorted,
  }
}

/** Future OpenAI (or other LLM) provider stub — same output contract */
export async function runOpenAIProvider(_ctx, _options = {}) {
  throw new Error('OpenAI insights provider is not configured yet. Use provider: "rules".')
}

/**
 * Unified entry point. Swap provider without changing callers.
 * @param {object} ctx
 * @param {{ provider?: 'rules'|'openai', openai?: object }} [options]
 */
export async function generateInsights(ctx, options = {}) {
  const provider = options.provider || 'rules'
  if (provider === 'openai') {
    return runOpenAIProvider(ctx, options.openai)
  }
  return runRuleEngine(ctx)
}

export function heatScoreFromStats(stats = {}) {
  const views = Number(stats.totalViews || 0)
  const saves = Number(stats.saves || 0)
  const matches = Number(stats.matches || 0)
  const offers = Number(stats.offers || 0)
  const messages = Number(stats.conversations ?? stats.questions ?? 0)
  const raw = views * 0.12 + saves * 4 + matches * 5 + offers * 10 + messages * 3
  return Math.max(0, Math.min(100, Math.round(raw / Math.max(6, Math.sqrt(views + 1)))))
}
