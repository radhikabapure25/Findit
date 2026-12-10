import type { ItemReport } from '../types/findit';

export function createSeedItems(): ItemReport[] {
  return [
    {
      id: 'item_101',
      type: 'found',
      title: 'Silver 14-inch Laptop',
      category: 'Electronics',
      location: 'Central Library, 2nd Floor North Desk',
      description:
        'Matte silver aluminum laptop left closed beside a black pen on the window table.',
      contact: 'library-desk@campus.edu',
      dateReported: '2026-12-10',
      status: 'open',
      createdAt: '2026-12-10T09:40:00.000Z',
      updatedAt: '2026-12-10T09:40:00.000Z',
    },
    {
      id: 'item_102',
      type: 'lost',
      title: 'Brown Leather Bifold Wallet',
      category: 'Wallets & IDs',
      location: 'West Courtyard Bench',
      description:
        'Stitched cognac brown leather wallet containing a student ID and transit pass.',
      contact: 'arjun.menon@campus.edu',
      dateReported: '2026-12-10',
      status: 'open',
      createdAt: '2026-12-10T08:15:00.000Z',
      updatedAt: '2026-12-10T08:15:00.000Z',
    },
    {
      id: 'item_103',
      type: 'found',
      title: 'Charcoal Over-Ear Wireless Headphones',
      category: 'Electronics',
      location: 'Computer Lab 3B',
      description:
        'Matte charcoal headphones inside a compact grey woven carrying case.',
      contact: 'lab-office@campus.edu',
      dateReported: '2026-12-09',
      status: 'open',
      createdAt: '2026-12-09T17:25:00.000Z',
      updatedAt: '2026-12-09T17:25:00.000Z',
    },
    {
      id: 'item_104',
      type: 'lost',
      title: 'MCA Data Structures Spiral Notebook',
      category: 'Books & Notes',
      location: 'Lecture Hall C, Row 4',
      description:
        'Graphite hardcover A5 notebook with handwritten exam notes and blue sticky tabs.',
      contact: '+91 98450 22190',
      dateReported: '2026-12-09',
      status: 'open',
      createdAt: '2026-12-09T13:05:00.000Z',
      updatedAt: '2026-12-09T13:05:00.000Z',
    },
    {
      id: 'item_105',
      type: 'found',
      title: 'Brass Keyring with Slate Strap',
      category: 'Keys',
      location: 'Main Cafeteria Counter',
      description:
        'Three brass house keys on a round ring attached to a dark grey woven fob.',
      contact: 'security-office@campus.edu',
      dateReported: '2026-12-08',
      status: 'returned',
      createdAt: '2026-12-08T15:30:00.000Z',
      updatedAt: '2026-12-09T11:10:00.000Z',
      returnedAt: '2026-12-09T11:10:00.000Z',
    },
    {
      id: 'item_106',
      type: 'found',
      title: 'Navy Waterproof Backpack',
      category: 'Bags',
      location: 'Main Gate Shuttle Stop',
      description:
        'Roll-top navy daypack with a black umbrella in the side pocket.',
      contact: 'reception@campus.edu',
      dateReported: '2026-12-07',
      status: 'returned',
      createdAt: '2026-12-07T18:20:00.000Z',
      updatedAt: '2026-12-08T09:45:00.000Z',
      returnedAt: '2026-12-08T09:45:00.000Z',
    },
  ];
}
