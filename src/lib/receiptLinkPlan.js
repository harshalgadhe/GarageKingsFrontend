export function archivePhone(value) {
  const digits = String(value || '').replace(/[\s().+-]/g, '')
  const local = /^(?:0091|91)\d{10}$/.test(digits) ? digits.slice(-10) : digits
  return /^[6-9]\d{9}$/.test(local) ? local : ''
}

const normalize = value => String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()

export function receiptLinkPlan(rows, selected, email) {
  const phone = archivePhone(selected.phone)
  const target = normalize(email)
  const matches = rows.filter(row => row.sk === selected.sk || (phone && archivePhone(row.phone) === phone))
  const accountConflict = matches.some(row => [row.email, row.linkedEmail].some(value => value && normalize(value) !== target))
  const eligible = [], review = [], linked = []
  for (const row of matches) {
    if (row.owner && normalize(row.linkedEmail) === target) {
      linked.push(row)
      continue
    }
    let reason = row.holdReason
    if (reason?.split(" · ").every(part => part.startsWith("Missing catalog model ") || part.startsWith("Missing SKU for "))) reason = ""
    if (row.owner || [row.email,row.linkedEmail,row.suggestion].some(value => value && normalize(value) !== target)) reason = 'Different customer email'
    else if (row.sk !== selected.sk && accountConflict) reason = 'Phone shared across email addresses'
    else if (row.sk !== selected.sk && (!normalize(selected.customer) || normalize(row.customer) !== normalize(selected.customer))) reason = 'Different or missing buyer name'
    else if (row.isPrebook || row.pendingBalance > 0 || row.items.some(item => item.isPrebook)) reason = 'Pre-order requires payment reconciliation'
    if (reason) review.push({ row, reason })
    else eligible.push(row)
  }
  return { eligible, review, linked }
}
