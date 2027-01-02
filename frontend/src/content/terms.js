/**
 * Gharse's Terms & Conditions: one document, in parts for everyone, customers, home cooks and
 * delivery partners. Shown on /terms and at sign-up. When the text changes in a way people must
 * agree to again, change TERMS_UPDATED (and TERMS_VERSION in the backend).
 */
export const TERMS_UPDATED = '2 January 2027';

export const TERMS = [
  {
    id: 'general',
    title: 'For everyone',
    emoji: '📜',
    intro: 'These terms apply to everyone who uses Gharse, on the website or in the app.',
    sections: [
      {
        heading: 'About Gharse',
        points: [
          'Gharse – Swad Har Ghar Ka ("Gharse", "we", "us") is an online marketplace where customers pre-order home-cooked food from home cooks near them, and delivery partners bring it to their door.',
          'Gharse does not cook, sell or deliver food itself. Each home cook is responsible for the food they make and sell. Gharse provides the platform, takes payments, arranges delivery and handles support.',
          'By creating an account or using Gharse, you agree to these terms. If you do not agree, please do not use Gharse.',
        ],
      },
      {
        heading: 'Your account',
        points: [
          'You must be at least 18 years old to open an account.',
          'Give your real name, mobile number and email, and keep them up to date.',
          'Keep your password secret. You are responsible for everything done with your account. Tell us at once if you think someone else is using it.',
          'One person, one account. Do not create fake accounts or accounts for someone else.',
        ],
      },
      {
        heading: 'Fair use',
        points: [
          'Do not misuse Gharse: no fraud, fake orders, fake reviews, abuse of other people, or attempts to break or overload the website.',
          'Treat home cooks, customers, delivery partners and our team with respect.',
          'We may remove content, limit features, or suspend or close an account that breaks these terms or the law. Where reasonable, we will tell you why.',
        ],
      },
      {
        heading: 'Payments',
        points: [
          'Prices are shown in Indian Rupees and include the food price and, for delivery, the delivery charge shown before you pay.',
          'Payments are processed securely by our payment partner, Razorpay. Gharse does not see or store your card or bank details.',
          'Refunds are sent back to the way you paid. Your bank may take a few working days to show the money.',
        ],
      },
      {
        heading: 'Your information',
        points: [
          'We use your details only to run Gharse: to take and deliver orders, pay home cooks and delivery partners, prevent fraud and support you.',
          'We share only what is needed: a home cook sees your name and order; a delivery partner sees your name, phone number and delivery address for that order.',
          'Identity documents sent for approval are kept private, seen only by our team for verification, and never shown to other users.',
          'We do not sell your personal information.',
        ],
      },
      {
        heading: 'Help and complaints',
        points: [
          'For any problem with an order, a payment or your account, open Help in the app. We aim to reply within 48 hours.',
          'We may change these terms. When we make important changes, we will show the new terms and, where needed, ask you to agree again.',
          'These terms follow the laws of India. Any dispute is subject to the courts of Bidar, Karnataka.',
        ],
      },
    ],
  },
  {
    id: 'customers',
    title: 'For customers',
    emoji: '🍛',
    intro: 'When you order food on Gharse.',
    sections: [
      {
        heading: 'Ordering ahead',
        points: [
          'Gharse is for pre-orders: each dish has an order deadline and a delivery day and time. Orders close at the deadline or when the food sells out.',
          'Your order is confirmed only once you have paid. Unpaid orders are held for a few minutes and then cancelled automatically, so the food can go to someone else.',
          'Check the food details before you order, including whether it is veg or non-veg. If you have an allergy, read the description carefully and ask the home cook through Help before ordering.',
        ],
      },
      {
        heading: 'Delivery and pickup',
        points: [
          'Give a correct address and a phone number where you can be reached on the delivery day.',
          'Share your delivery code with the delivery partner only when you receive your food. For pickup, show your pickup code at the kitchen.',
          'Delivery times are estimates. Home-cooked food is made fresh, and small delays can happen.',
        ],
      },
      {
        heading: 'Cancellations and refunds',
        points: [
          'You can cancel an order yourself only before paying.',
          'After paying, home cooks start buying ingredients and cooking, so a paid order cannot be cancelled by you in the app. If something goes wrong, contact us through Help and we will look at it.',
          'If a home cook cancels, the food cannot be delivered, or we cancel your order, you get a full refund.',
          'If food arrives wrong, damaged, spoilt or unsafe, tell us through Help within 24 hours of delivery, with photos if you can. We may give a full or part refund after checking.',
        ],
      },
      {
        heading: 'Reviews',
        points: [
          'After delivery you can rate the food. Reviews must be honest and about your own order.',
          'We may remove reviews that are rude, false, unrelated to the food, or share personal information.',
        ],
      },
    ],
  },
  {
    id: 'sellers',
    title: 'For home cooks (sellers)',
    emoji: '👩‍🍳',
    intro: 'When you sell food on Gharse. You start selling after we approve your seller details.',
    sections: [
      {
        heading: 'Registration and verification',
        points: [
          'Give your correct name, mobile number and residential address, and send the identity documents asked for in the app for approval.',
          'Only individual, home-based cooks may sell on Gharse. Do not register a restaurant, hotel, cloud kitchen or other commercial kitchen as a home kitchen.',
          'You must hold an FSSAI registration or licence where the law requires it, and show it to us when asked.',
          'Add correct bank or UPI details to receive your payments.',
          'Do not create fake accounts or take part in any fraud.',
        ],
      },
      {
        heading: 'Your food listings',
        points: [
          'Upload real photos of the food you make. Give an honest name, description and price, the number of portions, and the delivery day and time.',
          'Say clearly whether the food is veg or non-veg, and mention the main ingredients and common allergens (such as nuts, milk, gluten or egg) in the description.',
          'Gharse checks new food, and changes to its photos, name, details or price, before customers see them. We may correct, refuse or remove a listing that is not accurate or breaks these terms.',
          'Keep portions up to date, and stop new orders if you cannot cook more.',
        ],
      },
      {
        heading: 'Cooking and hygiene',
        points: [
          'Keep your kitchen, utensils and hands clean, and use fresh, safe ingredients and safe drinking water.',
          'Store and handle food safely, and pack it in clean, food-grade, leak-proof packaging.',
          'Never sell expired, stale, contaminated or unsafe food.',
          'Follow all food safety laws that apply to you, including FSSAI rules.',
        ],
      },
      {
        heading: 'Orders',
        points: [
          'Cook every confirmed portion, and have each order packed and ready by the delivery time, for the delivery partner or the customer picking it up.',
          'Check the pickup code before handing over an order.',
          'If you cannot complete an order (for example a missing ingredient or illness), tell us through Help at once, so we can inform the customer and refund them.',
          'Repeated cancellations, late orders or complaints may lead to limits on your account.',
        ],
      },
      {
        heading: 'Payments and commission',
        points: [
          'Customers pay Gharse. You earn the food price of each delivered order, minus Gharse\'s commission. The current commission is shown in the app before you sell; the delivery charge goes to the delivery partner.',
          'Your earnings are shown in the app and paid to your bank or UPI account on Gharse\'s settlement schedule.',
          'If we refund a customer because of a problem with your food, that amount may be deducted from your earnings.',
          'You are responsible for any taxes on your income. Report any payment problem through Help.',
        ],
      },
      {
        heading: 'Suspension',
        points: [
          'We may look into any complaint about your food or conduct, and hide your food while we do.',
          'Serious food safety problems or fraud may lead to immediate suspension, and repeated problems to closing your seller account, as the law allows.',
          'You can contact us through Help about any decision on your account.',
        ],
      },
    ],
  },
  {
    id: 'delivery',
    title: 'For delivery partners',
    emoji: '🛵',
    intro: 'When you deliver orders on Gharse. You start delivering after we approve your details.',
    sections: [
      {
        heading: 'Joining',
        points: [
          'Send your correct details and the documents asked for in the app: your photo, Aadhaar and, for a motor vehicle, a valid driving licence. Your vehicle must have the registration and insurance the law requires.',
          'You are an independent partner, not an employee of Gharse. You choose when you are online and which deliveries you accept.',
        ],
      },
      {
        heading: 'Delivering',
        points: [
          'Accept only deliveries you can complete on time. Collect the food from the kitchen at the agreed time, using the pickup code.',
          'Carry food carefully and keep it closed, clean and upright. Never open, eat, swap or tamper with an order.',
          'Hand the order to the customer and enter the delivery code they give you. Do not mark an order delivered before it is.',
          'Follow traffic laws, wear a helmet where required, and never ride under the influence of alcohol or drugs.',
          'Use customer and kitchen details only for the delivery. Do not contact customers for any other reason or keep their details.',
          'If you cannot complete a delivery, tell us through Help at once.',
        ],
      },
      {
        heading: 'Earnings',
        points: [
          'You earn the delivery charge of each order you deliver. Your earnings are shown in the app and paid to your bank or UPI account on Gharse\'s settlement schedule.',
          'You are responsible for your own fuel, vehicle, phone and any taxes on your income.',
        ],
      },
      {
        heading: 'Suspension',
        points: [
          'Late or missed deliveries, tampering, rude behaviour or misuse of customer details may lead to suspension or removal from Gharse.',
          'You can contact us through Help about any decision on your account.',
        ],
      },
    ],
  },
];

/** The parts someone signing up agrees to, theirs first. Everyone's one account can also sell food. */
export const TERMS_FOR = {
  user: ['general', 'customers', 'sellers'],
  delivery: ['general', 'delivery'],
};
