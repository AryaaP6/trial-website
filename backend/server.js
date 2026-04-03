require("dotenv").config();

const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 5001;

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  })
);
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Contact form API is running." });
});

app.post("/api/contact", async (req, res) => {
  try {
    console.log("Incoming request data:", req.body);

    const { name, phone, email, query } = req.body;

    if (!name || !phone || !email || !query) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(500).json({
        success: false,
        message: "Email service is not configured. Please add your environment variables.",
      });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: process.env.OWNER_EMAIL || process.env.EMAIL_USER,
      subject: "New Contact Form Submission",
      text: [
        "You received a new contact form submission.",
        "",
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Email: ${email}`,
        `Query: ${query}`
      ].join("\n"),
    };

    await transporter.sendMail(mailOptions);

    if (process.env.GOOGLE_SCRIPT_URL) {
      try {
        const sheetResponse = await fetch(process.env.GOOGLE_SCRIPT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name, phone, email, query }),
        });

        if (!sheetResponse.ok) {
          throw new Error(`Apps Script request failed with status ${sheetResponse.status}`);
        }
      } catch (sheetError) {
        console.error("Google Sheets sync failed:", sheetError);
      }
    } else {
      console.warn("GOOGLE_SCRIPT_URL is not configured. Skipping Google Sheets sync.");
    }

    return res.status(200).json({
      success: true,
      message: "Form submitted successfully.",
    });
  } catch (error) {
    console.error("Error while processing contact form:", error);

    return res.status(500).json({
      success: false,
      message: "Server error. Failed to process form submission.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
