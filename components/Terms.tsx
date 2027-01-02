
import React from 'react';
import { Link } from 'react-router-dom';

const Terms: React.FC = () => {
  return (
    <section className="bg-surface-page min-h-screen pt-32 pb-32 px-6">
      <div className="max-w-3xl mx-auto animate-fade-in">
        <h1 className="font-serif text-5xl text-wood-900 mb-12 font-medium">Terms of Service</h1>

        <div className="prose prose-lg font-serif text-wood-800 max-w-[72ch]">
          <p className="text-wood-600 text-sm mb-8">Last updated: January 2027</p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Overview</h2>
          <p>
            This website is operated by Adrian Rasmussen. By using it, you agree to these terms.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Buying a piece</h2>
          <p>
            The site does not take payment when you ask for a piece. You send a request, we confirm the piece, the final price and the shipping with you, and then you receive an invoice. Nothing is owed until you have agreed to it. Prices are in US dollars. A price shown on the site is a starting point, and extras such as a frame or lighting are added to it.
          </p>
          <p>
            You pay at least half to begin, and the rest when the piece is complete, before it is sent.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">The deposit, and changing your mind</h2>
          <p>
            The first half commits us both to the work, so it is not refunded. Sales are final unless we agree otherwise in writing. If the law where you live gives you a right to cancel or return, that right stays yours.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">How long it takes</h2>
          <p>
            A piece that is ready to go leaves in around two weeks. Pieces made to order, frames and lighting take longer. We agree on the time with you before you pay.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Commissions</h2>
          <p>
            Asking about a commission commits you to nothing. What is made, how long it takes and what it costs are agreed with you directly before any work begins.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Shipping, customs and damage</h2>
          <p>
            The buyer pays shipping, customs duties and import taxes. We always offer insurance through the shipping company.
          </p>
          <p>
            If a piece arrives damaged, write to us straight away with photographs. Many pieces can be repaired. If one is damaged beyond repair and it was insured, we settle it through the insurance. If you declined the insurance, we can remake it at a reduced price, which we agree on with you.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Every piece is its own</h2>
          <p>
            Each piece is made by hand, so yours will differ in small ways from the one in the photographs. Pictures marked "Render" are made images that give an idea of scale. They are not photographs of finished work.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Photographs and designs</h2>
          <p>
            The artwork, designs, photographs and words on this site belong to Adrian Rasmussen unless we say otherwise. You are welcome to post a photograph of the work if you credit him. You may not copy a design to make it or sell it.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Words you leave on the site</h2>
          <p>
            What you leave on a piece is public and may be read and shared by anyone. Leave only words that are yours to share. We take down words that are hateful, sexual, private to someone else, or spam.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">This website</h2>
          <p>
            We do our best to keep the site correct and running, but it is provided as it is. Nothing here takes away rights the law gives you.
          </p>

          <h2 className="font-serif text-2xl text-wood-900 mt-12 mb-4 font-medium">Contact</h2>
          <p>
            Questions about these terms can be sent to <a href="mailto:hello@adrianrasmussen.com" className="text-bronze-600 underline underline-offset-4 decoration-1 hover:text-bronze-800 transition-colors">
              hello@adrianrasmussen.com
            </a>.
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

export default Terms;
