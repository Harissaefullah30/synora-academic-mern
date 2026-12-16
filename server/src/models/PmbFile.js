import mongoose from 'mongoose';

const schema = new mongoose.Schema({ owner: { type: String, index: true }, type: String, data: String });
export default mongoose.model('PmbFile', schema);
