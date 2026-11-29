// Supabase Edge Function: gemini-assistant
// Authenticated Admin Copilot powered by Gemini 3.1 Flash Lite with Native Tool Calling

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ADMIN_EMAIL = "divineinyang636@gmail.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TOOL_DECLARATIONS = [
  {
    name: "get_platform_stats",
    description: "Retrieve live counts of registered students, notes, timetable classes, venues, assignments, and pending payments.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "list_assignments",
    description: "List coursework assignments from the database, optionally filtered by course_code.",
    parameters: {
      type: "OBJECT",
      properties: { course_code: { type: "STRING" } },
    },
  },
  {
    name: "create_assignment",
    description: "Create and publish a new assignment in the central database.",
    parameters: {
      type: "OBJECT",
      properties: {
        course_code: { type: "STRING" },
        title: { type: "STRING" },
        instructions: { type: "STRING" },
        due_date: { type: "STRING" },
        max_score: { type: "INTEGER" },
      },
      required: ["course_code", "title", "instructions", "due_date"],
    },
  },
  {
    name: "publish_announcement",
    description: "Publish an official departmental announcement to all students.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        content: { type: "STRING" },
        priority: { type: "STRING", enum: ["NORMAL", "URGENT"] },
      },
      required: ["title", "content"],
    },
  },
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: "Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? supabaseAnon;

    const authClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
      return new Response(JSON.stringify({ success: false, error: "Forbidden: Super Admin required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminDb = createClient(supabaseUrl, serviceRoleKey);
    const { data: roles } = await adminDb
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin");

    if (!roles || roles.length === 0) {
      return new Response(JSON.stringify({ success: false, error: "Forbidden: Admin role missing in user_roles" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { message, history = [] } = await req.json();
    if (!message) {
      return new Response(JSON.stringify({ success: false, error: "Message is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const geminiApiKey = Deno.env.get("GEMINI_API_KEY") || "";
    if (!geminiApiKey) {
      return new Response(JSON.stringify({ success: false, error: "GEMINI_API_KEY missing in Edge Function secrets" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const contents = [
      ...history.slice(-10).map((m: any) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: String(m.text || "") }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    const executedTools: any[] = [];
    let replyText = "Done.";

    for (let step = 0; step < 4; step++) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: {
              parts: [{
                text: "You are CS HUB AI ASSISTANT for UNICAL 100L Computer Science Super Admin. Always execute backend tools before claiming success, ask for missing fields before creating records, and never approve/reject payments or modify roles.",
              }],
            },
            contents,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          }),
        }
      );

      const data = await geminiRes.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const calls = parts.filter((p: any) => p.functionCall);
      const texts = parts.filter((p: any) => p.text).map((p: any) => p.text);

      if (calls.length === 0) {
        replyText = texts.join("\n\n") || "Done.";
        break;
      }

      contents.push({ role: "model", parts });
      const responses: any[] = [];

      for (const part of calls) {
        const { name, args = {} } = part.functionCall;
        let result: any = { success: false, error: "Unknown tool" };

        if (name === "get_platform_stats") {
          const [pRes, aRes, nRes, payRes] = await Promise.all([
            adminDb.from("profiles").select("*", { count: "exact", head: true }),
            adminDb.from("assignments").select("*", { count: "exact", head: true }),
            adminDb.from("course_notes").select("*", { count: "exact", head: true }),
            adminDb.from("payments").select("*", { count: "exact", head: true }).eq("status", "PENDING"),
          ]);
          result = {
            success: true,
            totalProfiles: pRes.count || 0,
            totalAssignments: aRes.count || 0,
            totalNotes: nRes.count || 0,
            pendingPayments: payRes.count || 0,
          };
        } else if (name === "list_assignments") {
          let q = adminDb.from("assignments").select("*").order("created_at", { ascending: false });
          if (args.course_code) q = q.eq("course_code", String(args.course_code).toUpperCase());
          const { data: rows, error } = await q;
          result = error ? { success: false, error: error.message } : { success: true, assignments: rows };
        } else if (name === "create_assignment") {
          const { data: row, error } = await adminDb
            .from("assignments")
            .insert({
              course_code: String(args.course_code).toUpperCase(),
              title: args.title,
              instructions: args.instructions,
              due_date: args.due_date,
              max_score: args.max_score || 20,
              created_by: user.id,
            })
            .select()
            .single();
          result = error ? { success: false, error: error.message } : { success: true, record: row };
        } else if (name === "publish_announcement") {
          const { data: row, error } = await adminDb
            .from("announcements")
            .insert({
              title: args.title,
              content: args.content,
              priority: args.priority === "URGENT" ? "URGENT" : "NORMAL",
              target_level: "100",
              author_name: "Divine Christopher Inyang",
            })
            .select()
            .single();
          result = error ? { success: false, error: error.message } : { success: true, record: row };
        }

        executedTools.push({ tool: name, args, success: Boolean(result.success), result });
        responses.push({ functionResponse: { name, response: result } });
      }

      contents.push({ role: "user", parts: responses });
    }

    return new Response(JSON.stringify({ success: true, message: replyText, executedTools }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
