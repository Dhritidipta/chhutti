// Holiday lists for 2027, copied from the published orders. Dates that follow
// the moon (marked `moon`) can still move by a day when the time comes.

const moon = true;

export const YEAR = 2027;

export const LISTS = {
  // Ministry of Personnel (DoPT), gazetted holidays for central government offices in Delhi.
  central: {
    label: 'Central government',
    source: 'the DoPT list of gazetted holidays for 2027',
    holidays: [
      { date: '2027-01-26', name: 'Republic Day' },
      { date: '2027-03-10', name: 'Eid-ul-Fitr', moon },
      { date: '2027-03-23', name: 'Holi' },
      { date: '2027-03-26', name: 'Good Friday' },
      { date: '2027-04-15', name: 'Ram Navami' },
      { date: '2027-04-19', name: 'Mahavir Jayanti' },
      { date: '2027-05-17', name: 'Bakrid', moon },
      { date: '2027-05-20', name: 'Buddha Purnima' },
      { date: '2027-06-16', name: 'Muharram', moon },
      { date: '2027-08-15', name: 'Independence Day, Milad-un-Nabi' },
      { date: '2027-08-25', name: 'Janmashtami' },
      { date: '2027-10-02', name: 'Gandhi Jayanti' },
      { date: '2027-10-09', name: 'Dussehra' },
      { date: '2027-10-29', name: 'Diwali' },
      { date: '2027-11-14', name: 'Guru Nanak Jayanti' },
      { date: '2027-12-25', name: 'Christmas' },
    ],
  },
  // Government of West Bengal, notification 4418-F(P2) of 3 December 2026:
  // the public holidays of List I, and those of its holidays that fall on a Sunday.
  westBengal: {
    label: 'West Bengal',
    source: 'West Bengal notification 4418-F(P2), List I',
    holidays: [
      { date: '2027-01-01', name: "New Year's Day" },
      { date: '2027-01-12', name: 'Vivekananda Jayanti' },
      { date: '2027-01-23', name: 'Netaji Jayanti' },
      { date: '2027-01-26', name: 'Republic Day' },
      { date: '2027-02-11', name: 'Saraswati Puja' },
      { date: '2027-03-10', name: 'Eid-ul-Fitr', moon },
      { date: '2027-03-22', name: 'Dol Jatra' },
      { date: '2027-03-26', name: 'Good Friday' },
      { date: '2027-04-14', name: 'Ambedkar Jayanti' },
      { date: '2027-04-15', name: 'Nababarsha, Ram Navami' },
      { date: '2027-04-19', name: 'Mahavir Jayanti' },
      { date: '2027-05-01', name: 'May Day' },
      { date: '2027-05-09', name: 'Rabindra Jayanti' },
      { date: '2027-05-17', name: 'Bakrid', moon },
      { date: '2027-05-20', name: 'Buddha Purnima' },
      { date: '2027-06-16', name: 'Muharram', moon },
      { date: '2027-07-06', name: 'Syama Prasad Mookerjee Jayanti' },
      { date: '2027-08-15', name: 'Independence Day' },
      { date: '2027-08-25', name: 'Janmashtami' },
      { date: '2027-09-29', name: 'Mahalaya' },
      { date: '2027-10-02', name: 'Gandhi Jayanti' },
      { date: '2027-10-06', name: 'Durga Puja, Saptami' },
      { date: '2027-10-07', name: 'Durga Puja, Ashtami' },
      { date: '2027-10-08', name: 'Durga Puja, Navami' },
      { date: '2027-10-09', name: 'Durga Puja, Navami' },
      { date: '2027-10-10', name: 'Durga Puja, Dashami' },
      { date: '2027-10-15', name: 'Lakshmi Puja' },
      { date: '2027-10-28', name: 'Kali Puja' },
      { date: '2027-11-04', name: 'Chhath Puja' },
      { date: '2027-11-14', name: 'Guru Nanak Jayanti' },
      { date: '2027-12-25', name: 'Christmas' },
    ],
  },
};
