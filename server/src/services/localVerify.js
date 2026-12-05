export const LOCAL_OTP_CODE = "123456";
export const LOCAL_OTP_RECIPIENT = "+10000000000";

export function createLocalVerify() {
  return {
    demoCode: LOCAL_OTP_CODE,
    async send() {
      return "local-demo-verification";
    },
    async check(_phoneNumber, code) {
      return code === LOCAL_OTP_CODE;
    },
  };
}
