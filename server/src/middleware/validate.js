/**
 * Middleware factory to validate request against a Zod schema.
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (err) {
      if (err.issues?.length) {
        return res.status(400).json({
          error: err.issues[0].message,
          details: err.issues.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      return res.status(400).json({ error: 'Invalid request' });
    }
  };
}

module.exports = {
  validate,
};
