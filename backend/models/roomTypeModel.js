const mongoose = require('mongoose');

const roomTypeSchema = new mongoose.Schema({
    roomTypeId: {
        type: String,
        required: true,
        unique: true,
        default: () => `RT_${Date.now()}${Math.random().toString(36).slice(2,8)}`
    },
    typeName: { 
        type: String, 
        required: true, 
        unique: true 
    }, // Single, Double, Suite...
    description: { 
        type: String 
    },
    imageUrl: {
        type: String,
        trim: true,
        default: '',
        maxlength: 2048,
        validate: {
            validator(value) {
                if (value === '') return true;
                try {
                    const url = new URL(value);
                    return url.protocol === 'https:' && !url.username && !url.password;
                } catch {
                    return false;
                }
            },
            message: 'Room type image must use an HTTPS URL without embedded credentials'
        }
    },
    basePrice: { 
        type: Number, 
        required: true, 
        min: 0 
    },
    capacity: { 
        type: Number, 
        required: true, 
        min: 1 
    },
    amenities: [{ 
        type: String 
    }] // ["wifi", "tv", "ac", "bathtub"]
}, { timestamps: true });

module.exports = mongoose.model('RoomType', roomTypeSchema);
