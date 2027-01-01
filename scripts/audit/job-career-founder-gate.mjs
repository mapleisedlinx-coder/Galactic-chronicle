/** Exact row provenance and accounting. An incomplete prefix may be audited but
 * is never an authorization to start careers. Recorded anomalies remain data. */
export function validFounderRow(r,expected,pin,rows,owners){
 const owner=r?.initialOwner,missing=r?.missingReceipts===undefined?0:r.missingReceipts;
 return !!(expected&&r&&r.pin===pin&&r.era===expected.era&&r.difficulty===expected.difficulty&&r.path===expected.path&&
  Number.isSafeInteger(r.case)&&r.seed===82000+r.case&&r.ambientSeed===197000000+r.case&&r.initialAge===0&&r.workPolicy==='adaptive'&&
  r.terminal===true&&r.alive===false&&typeof owner==='string'&&owner.trim().length>0&&owner===r.finalOwner&&!owners.has(owner)&&!rows.has(r.case)&&
  Number.isSafeInteger(r.years)&&r.years>=0&&Number.isSafeInteger(r.finalAge)&&r.finalAge===r.years&&Number.isSafeInteger(r.finalYear)&&Number.isSafeInteger(r.annualRecords)&&r.annualRecords===r.years&&Number.isFinite(r.finalCash)&&
  Number.isSafeInteger(r.receipts)&&r.receipts>=0&&r.receipts<=r.years&&Number.isSafeInteger(missing)&&missing>=0&&r.receipts+missing===r.years&&Array.isArray(r.anomalies));
}
