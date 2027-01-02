
import React from 'react';
import { Link } from 'react-router-dom';

const PrivacyPolicy: React.FC = () => {
  return (
    <section className="bg-surface-page min-h-screen pt-32 pb-32 px-6">
      <div className="max-w-3xl mx-auto animate-fade-in">
        <h1 className="font-serif text-5xl text-wood-900 mb-12 font-medium">Privacy Policy</h1>

        <div className="prose prose-lg font-serif text-wood-800 max-w-[72ch]">
          <p className="text-wood-600 text-sm mb-8">Last updated: January 2027</p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Requests to buy or commission</h2>
          <p>
            When you ask about a piece or a commission, we keep your name, your email, what you wrote, and what you told us about it: the piece, its size, where it would go, your budget and your timing. It is emailed to the studio and kept in our database, so a request is not lost if an email goes astray. You get one email back to say it arrived.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Words you leave on a piece</h2>
          <p>
            You can leave words on a piece without an account. They are public, with the name and the Instagram you choose to show, or with neither. If you give an email it is never shown. It only lets someone write to you through the site, and only after you say yes from your own inbox.
          </p>
          <p>
            Words left on a piece are meant to stay with it. You can add to yours later, from the same phone or computer or from your account, but the site has no button to erase them. If you need them taken down, write to us. We take down abuse.
          </p>
          <p>
            To stop floods of messages we keep a scrambled form of the internet address they came from. It cannot be turned back into your address by reading it, and it is never shown.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">If you already live with a piece</h2>
          <p>
            If you write to us about a piece you already have, we keep your name, your email, your city, your story and any photographs you send. Only the studio sees them, unless you choose to show them.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Accounts</h2>
          <p>
            If you make an account, we keep your email address and name, and a hashed password if you choose to sign in with one. You can also sign in with Google, or with a six-digit code we send to your email. We keep a record of each sign-in session, including the IP address and browser it came from. If you save collections, those are kept with your account. The same account works on mandalacodes.com.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">What stays in your own browser</h2>
          <p>
            Pieces you save, the rooms you try them in, and settings such as inches or centimetres are kept in your browser, not by us. Clearing your browser removes them.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Cookies and visitor counts</h2>
          <p>
            We use only the cookies the site needs, such as keeping you signed in. We do not use tracking cookies. Cloudflare counts visits without cookies. When a request is sent, Cloudflare Zaraz notes that it happened, with the kind of commission and the budget range. It does not receive your name, email or message.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Who helps us run the site</h2>
          <p>
            Cloudflare hosts the site and its database. Resend sends our emails. Kit sends the newsletter, only if you subscribe. Google is involved only if you sign in with it. Stripe handles a payment only if you pay by card. Each has its own privacy policy. We do not sell your information.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Seeing, correcting or removing what we hold</h2>
          <p>
            You can ask to see, correct or remove your personal information at any time by writing to <a href="mailto:hello@adrianrasmussen.com" className="text-bronze-600 underline underline-offset-4 decoration-1 hover:text-bronze-800 transition-colors">
              hello@adrianrasmussen.com
            </a>. Some things we have to keep, such as the records of a sale. Tell us what you want removed and we will tell you plainly what we can do.
          </p>
        </div>

        <div className="mt-16 pt-8 border-t border-wood-200">
          <Link
            to="/"
            className="font-label text-xs uppercase tracking-[0.1em] text-wood-600 hover:text-wood-900 transition-colors font-semibold"
          >
            &larr; Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
};

export default PrivacyPolicy;
