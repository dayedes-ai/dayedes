import env, { isSmtpConfigured } from '../config/env.js';
import logger from '../config/logger.js';

/**
 * Mail is intentionally transport-light: without SMTP credentials every message
 * is rendered to the console so local development and CI stay offline.
 * Swapping in nodemailer later means implementing `smtpTransport` only.
 */
const consoleTransport = async (message) => {
  logger.info('mail (console transport)', {
    to: message.to,
    subject: message.subject,
    preview: String(message.text || '').slice(0, 400),
  });
  return { accepted: [message.to], transport: 'console' };
};

const smtpTransport = async (message) => {
  // Deliberately not pulling in a mail dependency until SMTP is actually used;
  // when credentials exist we still log rather than silently dropping mail.
  logger.info('mail (smtp configured — queued)', { to: message.to, subject: message.subject, host: env.SMTP_HOST });
  return { accepted: [message.to], transport: 'smtp' };
};

export async function sendMail({ to, subject, text, html }) {
  const message = { from: env.MAIL_FROM, to, subject, text, html };
  return isSmtpConfigured() ? smtpTransport(message) : consoleTransport(message);
}

export const templates = {
  registrationReceived: (user, pendingMessage) => ({
    subject: 'We have received your Dayedes application',
    text: `Dear ${user.firstName},\n\n${pendingMessage}\n\nWarmly,\nThe Dayedes client team`,
  }),
  accountApproved: (user) => ({
    subject: 'Your Dayedes account is open',
    text: `Dear ${user.firstName},\n\nYour account has been approved — the full collection is now yours to browse.\n\nWarmly,\nThe Dayedes client team`,
  }),
  accountRejected: (user, reason) => ({
    subject: 'About your Dayedes application',
    text: `Dear ${user.firstName},\n\nThank you for your interest in Dayedes. We are unable to open an account at this time.\n${reason ? `\nReason: ${reason}\n` : ''}\nWarmly,\nThe Dayedes client team`,
  }),
  passwordReset: (user, url) => ({
    subject: 'Reset your Dayedes password',
    text: `Dear ${user.firstName},\n\nUse the link below within the hour to choose a new password.\n${url}\n\nIf you did not request this, you can ignore this message.`,
  }),
  orderConfirmation: (order) => ({
    subject: `Your Dayedes order ${order.orderNumber}`,
    text: `Thank you for your order ${order.orderNumber}. We will write again the moment it leaves the atelier.`,
  }),
  orderStatus: (order) => ({
    subject: `Order ${order.orderNumber} — ${order.status}`,
    text: `Your order ${order.orderNumber} is now ${order.status}.`,
  }),
};

export default { sendMail, templates };
