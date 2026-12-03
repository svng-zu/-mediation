// 사업자 정보 (전자상거래법상 표시 의무). 배포 환경변수로 채우세요.
export const SITE = {
  name: '넘김',
  company: process.env.BIZ_COMPANY || '(상호 미등록)',
  ceo: process.env.BIZ_CEO || '(대표자)',
  bizNo: process.env.BIZ_NO || '(사업자등록번호 등록 전)',
  mailOrder: process.env.BIZ_MAILORDER_NO || '(통신판매업 신고 전)',
  address: process.env.BIZ_ADDRESS || '(사업장 주소)',
  email: process.env.BIZ_EMAIL || '(문의 이메일)',
  phone: process.env.BIZ_PHONE || '',
  feeRate: Number(process.env.FEE_RATE || 0.07),
  escrowRate: Number(process.env.ESCROW_RATE || 0.008),
};
export const paymentMode = () => (process.env.PAYMENT_MODE === 'toss' ? 'toss' : 'mock');
