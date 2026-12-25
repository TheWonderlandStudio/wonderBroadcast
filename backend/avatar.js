import crypto from 'node:crypto'
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3'

const DEFAULT_BUCKET = 'wonder-broadcast-avatars'
const DEFAULT_REGION = 'us-east-2'
const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const FETCH_TIMEOUT_MS = 10000
const AVATAR_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])

let client = null
let clientKey = ''

function getConfig() {
  return {
    endpoint: (process.env.AWS_ENDPOINT_URL_S3 || process.env.S3_ENDPOINT || '').trim(),
    region: (process.env.AWS_REGION || process.env.S3_REGION || DEFAULT_REGION).trim(),
    accessKeyId: (process.env.AWS_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: (process.env.AWS_SECRET_ACCESS_KEY || '').trim(),
    bucket: (process.env.S3_BUCKET || DEFAULT_BUCKET).trim() || DEFAULT_BUCKET,
  }
}

export function isAvatarStorageConfigured() {
  const config = getConfig()
  return Boolean(config.endpoint && config.accessKeyId && config.secretAccessKey)
}

function getClient() {
  const config = getConfig()
  const key = [
    config.endpoint,
    config.region,
    config.accessKeyId,
    config.secretAccessKey,
  ].join('|')
  if (!client || clientKey !== key) {
    client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    })
    clientKey = key
  }
  return client
}

export function avatarHash(email) {
  return crypto
    .createHash('sha256')
    .update(String(email || '').trim().toLowerCase())
    .digest('hex')
}

function avatarKeyForHash(hash) {
  return `avatars/${hash}`
}

export function avatarKey(email) {
  return avatarKeyForHash(avatarHash(email))
}

function errorCode(err) {
  return err?.Code || err?.name || ''
}

function isNotFound(err) {
  const code = errorCode(err)
  return (
    code === 'NotFound' ||
    code === 'NoSuchKey' ||
    code === 'NoSuchBucket' ||
    err?.$metadata?.httpStatusCode === 404
  )
}

async function ensureBucket() {
  const config = getConfig()
  const s3 = getClient()
  try {
    await s3.send(new HeadBucketCommand({ Bucket: config.bucket }))
    return
  } catch (err) {
    if (!isNotFound(err)) {
      console.warn('Avatar storage bucket check failed:', errorCode(err) || err?.message)
      return
    }
  }
  try {
    await s3.send(new CreateBucketCommand({ Bucket: config.bucket }))
  } catch (err) {
    const code = errorCode(err)
    if (code !== 'BucketAlreadyOwnedByYou' && code !== 'BucketAlreadyExists') {
      throw err
    }
  }
}

export async function uploadAvatar(email, pictureUrl) {
  if (!isAvatarStorageConfigured()) return false
  if (typeof pictureUrl !== 'string' || !/^https?:\/\//i.test(pictureUrl)) return false

  try {
    const response = await fetch(pictureUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'image/*' },
    })
    if (!response.ok) {
      console.warn('Could not download Google profile picture:', response.status)
      return false
    }
    const headerType = String(response.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase()
    if (headerType && !AVATAR_CONTENT_TYPES.has(headerType)) {
      console.warn('Unexpected profile picture content type:', headerType)
      return false
    }
    const buffer = Buffer.from(await response.arrayBuffer())
    if (!buffer.length || buffer.length > MAX_AVATAR_BYTES) {
      console.warn('Profile picture size is not supported.')
      return false
    }

    const config = getConfig()
    const s3 = getClient()
    const params = {
      Bucket: config.bucket,
      Key: avatarKey(email),
      Body: buffer,
      ContentType: headerType || 'image/jpeg',
      CacheControl: 'public, max-age=86400',
    }
    try {
      await s3.send(new PutObjectCommand(params))
    } catch (err) {
      if (!isNotFound(err)) throw err
      await ensureBucket()
      await s3.send(new PutObjectCommand(params))
    }
    return true
  } catch (err) {
    console.warn('Could not store Google profile picture:', err?.message || err)
    return false
  }
}

export async function avatarExists(email) {
  if (!isAvatarStorageConfigured()) return false
  try {
    await getClient().send(
      new HeadObjectCommand({ Bucket: getConfig().bucket, Key: avatarKey(email) }),
    )
    return true
  } catch (err) {
    if (!isNotFound(err)) {
      console.warn('Could not check stored profile picture:', err?.message || err)
    }
    return false
  }
}

export async function getAvatarObjectByHash(hash) {
  if (!isAvatarStorageConfigured()) return null
  if (!/^[a-f0-9]{64}$/.test(hash)) return null
  try {
    const object = await getClient().send(
      new GetObjectCommand({
        Bucket: getConfig().bucket,
        Key: avatarKeyForHash(hash),
      }),
    )
    return {
      body: object.Body,
      contentType: object.ContentType || 'image/jpeg',
      contentLength: object.ContentLength,
    }
  } catch (err) {
    if (!isNotFound(err)) {
      console.warn('Could not read stored profile picture:', err?.message || err)
    }
    return null
  }
}
