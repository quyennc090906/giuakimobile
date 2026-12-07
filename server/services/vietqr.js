const tlv = (id, value) => `${id}${String(Buffer.byteLength(String(value), 'utf8')).padStart(2, '0')}${value}`

function crc16(input) {
  let crc = 0xffff
  for (const byte of Buffer.from(input, 'utf8')) {
    crc ^= byte << 8
    for (let i=0;i<8;i++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
    crc &= 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4,'0')
}

export function makeVietQr({ amount, orderId }) {
  const bin = process.env.BANK_BIN || '970422'
  const bankName = process.env.BANK_NAME || (bin === '970422' ? 'MB Bank' : `Ngân hàng (${bin})`)
  const account = process.env.BANK_ACCOUNT || '1234567890'
  const accountName = (process.env.BANK_ACCOUNT_NAME || 'SWIFTSHOP DEMO').slice(0,25)
  const city = (process.env.BANK_CITY || 'HANOI').slice(0,15)
  const merchant = tlv('00','A000000727') + tlv('01',bin) + tlv('02',account) + tlv('03','QRIBFTTA')
  const raw = tlv('00','01') + tlv('01','12') + tlv('38',merchant) + tlv('53','704') + tlv('54',String(Math.round(amount))) + tlv('58','VN') + tlv('59',accountName) + tlv('60',city) + tlv('62',tlv('08',orderId)) + '6304'
  return { payload: `${raw}${crc16(raw)}`, bank_bin: bin, bank_name: bankName, account, account_name: accountName, amount: Math.round(amount), memo: orderId, expires_at: new Date(Date.now()+15*60*1000).toISOString(), demo: !process.env.BANK_BIN || !process.env.BANK_ACCOUNT }
}
