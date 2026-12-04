# MERN migration setup

# 1. Install dependencies
npm install

# 2. Create a MongoDB database
# Start local MongoDB, or provide a MongoDB Atlas connection string.

# 3. Configure environment variables
cp .env.example .env
# Edit MONGO_URI and JWT_SECRET. Generate JWT_SECRET with:
# openssl rand -base64 48

# 4. Run both servers
npm run dev

# Development URLs
# React: http://localhost:5173
# Express: http://localhost:5000

# 5. Production build and server
npm run build
npm start

# Express serves the generated dist/ directory on the PORT from .env.
