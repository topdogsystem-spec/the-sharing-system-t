// Server functions for per-video testimonials shown on Sharing Plus pages.
// Admins manage them (up to 4 per video); the public share pages read them
// anonymously through the anon SELECT policy.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type VideoTestimonial = {
  id: string;
  youtubeId: string;
  firstName: string;
  rating: number;
  testimonial: string;
  position: number;
};

/** Public read: all testimonials for one video, ordered. */
export const getVideoTestimonials = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ youtubeId: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("video_testimonials")
      .select("id, youtube_id, first_name, rating, testimonial, position")
      .eq("youtube_id", data.youtubeId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) return [] as VideoTestimonial[];
    return (rows ?? []).map((r: any) => ({
      id: r.id,
      youtubeId: r.youtube_id,
      firstName: r.first_name,
      rating: r.rating,
      testimonial: r.testimonial,
      position: r.position,
    })) as VideoTestimonial[];
  });

/** Public read: testimonials for many videos at once (bundle page). */
export const getVideoTestimonialsBulk = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        youtubeIds: z.array(z.string().min(1).max(64)).min(1).max(20),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("video_testimonials")
      .select("id, youtube_id, first_name, rating, testimonial, position")
      .in("youtube_id", data.youtubeIds)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    const out: Record<string, VideoTestimonial[]> = {};
    if (error) return out;
    for (const r of (rows ?? []) as any[]) {
      const t: VideoTestimonial = {
        id: r.id,
        youtubeId: r.youtube_id,
        firstName: r.first_name,
        rating: r.rating,
        testimonial: r.testimonial,
        position: r.position,
      };
      (out[r.youtube_id] ??= []).push(t);
    }
    return out;
  });

/** Admin-only: list every testimonial for a video (management view). */
export const listVideoTestimonialsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ youtubeId: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuperAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (!isAdmin && !isSuperAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    const { data: rows } = await admin
      .from("video_testimonials")
      .select("id, youtube_id, first_name, rating, testimonial, position")
      .eq("youtube_id", data.youtubeId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    return (rows ?? []).map((r: any) => ({
      id: r.id,
      youtubeId: r.youtube_id,
      firstName: r.first_name,
      rating: r.rating,
      testimonial: r.testimonial,
      position: r.position,
    })) as VideoTestimonial[];
  });

/** Admin-only: add a testimonial (max 4 per video). */
export const addVideoTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        youtubeId: z.string().min(1).max(64),
        firstName: z.string().trim().min(1).max(60),
        rating: z.number().int().min(1).max(5),
        testimonial: z.string().trim().min(1).max(600),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuperAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (!isAdmin && !isSuperAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    const { count } = await admin
      .from("video_testimonials")
      .select("id", { count: "exact", head: true })
      .eq("youtube_id", data.youtubeId);
    if ((count ?? 0) >= 4) {
      throw new Error("This video already has the maximum of 4 testimonials.");
    }
    const { data: row, error } = await admin
      .from("video_testimonials")
      .insert({
        youtube_id: data.youtubeId,
        first_name: data.firstName,
        rating: data.rating,
        testimonial: data.testimonial,
        position: count ?? 0,
      })
      .select("id, youtube_id, first_name, rating, testimonial, position")
      .single();
    if (error) throw new Error(error.message);
    return {
      id: row.id,
      youtubeId: row.youtube_id,
      firstName: row.first_name,
      rating: row.rating,
      testimonial: row.testimonial,
      position: row.position,
    } as VideoTestimonial;
  });

/** Admin-only: delete a testimonial. */
export const deleteVideoTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuperAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (!isAdmin && !isSuperAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    const { error } = await admin
      .from("video_testimonials")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Public read: count of testimonials for one video (lightweight, for the badge). */
export const getVideoTestimonialsCount = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ youtubeId: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("video_testimonials")
      .select("id", { count: "exact", head: true })
      .eq("youtube_id", data.youtubeId);
    return count ?? 0;
  });

/** Admin-only: update an existing testimonial (first name, rating, text). */
export const updateVideoTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        id: z.string().uuid(),
        firstName: z.string().trim().min(1).max(60),
        rating: z.number().int().min(1).max(5),
        testimonial: z.string().trim().min(1).max(600),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isSuperAdmin } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (!isAdmin && !isSuperAdmin) {
      throw new Error("Forbidden: admin access required");
    }
    const { data: row, error } = await admin
      .from("video_testimonials")
      .update({
        first_name: data.firstName,
        rating: data.rating,
        testimonial: data.testimonial,
      })
      .eq("id", data.id)
      .select("id, youtube_id, first_name, rating, testimonial, position")
      .single();
    if (error) throw new Error(error.message);
    return {
      id: row.id,
      youtubeId: row.youtube_id,
      firstName: row.first_name,
      rating: row.rating,
      testimonial: row.testimonial,
      position: row.position,
    } as VideoTestimonial;
  });
