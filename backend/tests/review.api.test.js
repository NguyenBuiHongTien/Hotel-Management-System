const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../app');
const { reviewInvitation } = require('../utils/reviewInvitation');
const Booking = require('../models/bookingModel');
const Review = require('../models/reviewModel');

const bookingId = '507f1f77bcf86cd799439011';
const app = createApp();
const invitation = () => new URL(reviewInvitation({ status: 'checked_out', _id: bookingId })).hash.slice(1);

describe('stay reviews', () => {
  afterEach(() => jest.restoreAllMocks());

  it('rejects a regular session token as a review invitation', async () => {
    const token = jwt.sign({ sub: bookingId }, process.env.JWT_SECRET);
    await request(app).post('/api/reviews/submit').send({ token, rating: 5 }).expect(403);
  });

  it('rejects ratings outside the supported range', async () => {
    await request(app).post('/api/reviews/submit').send({ token: invitation(), rating: 6 }).expect(400);
  });

  it('requires a checked-out booking even with a valid invitation', async () => {
    const find = jest.spyOn(Booking, 'findOne').mockReturnValue({ populate: jest.fn().mockResolvedValue(null) });
    await request(app).post('/api/reviews/submit').send({ token: invitation(), rating: 4 }).expect(403);
    expect(find).toHaveBeenCalledWith({ _id: bookingId, status: 'checked_out' });
  });

  it('accepts a review once per booking', async () => {
    jest.spyOn(Booking, 'findOne').mockReturnValue({
      populate: jest.fn().mockResolvedValue({ _id: bookingId, room: { _id: 'room-1', roomType: 'type-1' } }),
    });
    const create = jest.spyOn(Review, 'create')
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: 11000 }));
    const review = { token: invitation(), rating: 4, comment: 'Quiet room.' };
    await request(app).post('/api/reviews/submit').send(review).expect(201);
    await request(app).post('/api/reviews/submit').send(review).expect(409);
    expect(create).toHaveBeenCalledWith({
      booking: bookingId, room: 'room-1', roomType: 'type-1', rating: 4, comment: 'Quiet room.',
    });
  });
});

