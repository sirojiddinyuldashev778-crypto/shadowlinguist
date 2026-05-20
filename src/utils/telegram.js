/**
 * Mock utility function to send data to a Telegram bot.
 * In a real-world scenario, you would securely call an backend API,
 * which then communicates with Telegram to avoid exposing your Bot Token.
 */

const BOT_TOKEN = 'YOUR_TELEGRAM_BOT_TOKEN_HERE';
const CHAT_ID = 'YOUR_TELEGRAM_CHAT_ID_HERE';

export const sendDataToTelegram = async (data) => {
  const message = `
🎓 *New Registration (ShadowLinguist)*
👤 *Name:* ${data.fullName}
📚 *Group/ID:* ${data.academicGroup}
🌐 *Level:* ${data.languageLevel}
  `;

  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;

  console.log('--- Mock Telegram API Request ---');
  console.log('Endpoint:', url);
  console.log('Payload:', {
    chat_id: CHAT_ID,
    text: message,
    parse_mode: 'Markdown',
  });
  console.log('---------------------------------');
  
  // MOCK DELAY for UI demonstration
  return new Promise((resolve) => setTimeout(resolve, 1500));

  /* 
  // UNCOMMENT TO ACTUALLY SEND (requires valid BOT_TOKEN and CHAT_ID)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: message,
        parse_mode: 'Markdown',
      }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    console.log('Success:', result);
    return result;
  } catch (error) {
    console.error('Error sending message to Telegram:', error);
    throw error;
  }
  */
};
