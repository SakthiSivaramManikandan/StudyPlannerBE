const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.use(
  new GoogleStrategy(
    {
      clientID:     process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:  process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/v1/auth/google/callback',
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) return done(new Error('No email returned from Google'), null);

        // Find existing user or create one
        let user = await User.findOne({ email });

        if (!user) {
          user = await User.create({
            name:       profile.displayName || email.split('@')[0],
            email,
            // Random strong password — Google users log in via OAuth only
            password:   require('crypto').randomBytes(32).toString('hex'),
            role:       'student',
            googleId:   profile.id,
          });
        } else if (!user.googleId) {
          // Link Google to an existing email/password account
          user.googleId = profile.id;
          await user.save({ validateBeforeSave: false });
        }

        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

// Not using sessions — JWT only; these are required by passport but won't be used
passport.serializeUser((user, done) => done(null, user._id));
passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

module.exports = passport;
