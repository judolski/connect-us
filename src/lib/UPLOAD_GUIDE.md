# Image/File Upload Guide

Complete guide for implementing image and file uploads in Connect-Us.

## Overview

The upload system provides:
- **File validation** (type, size)
- **Image compression** before upload
- **Drag-and-drop support**
- **Progress tracking**
- **Multiple upload modes** (single, batch)
- **Error handling with retry**
- **React hooks** for easy integration
- **Reusable UI components**

## Components

### FileUploadInput

Flexible file upload input with drag-and-drop support.

```tsx
import { FileUploadInput } from '@/components/FileUploadInput';

export default function ProfilePictureUpload() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  return (
    <FileUploadInput
      accept="image/*"
      variant="default" // 'default', 'compact', 'minimal'
      label="Upload Profile Picture"
      description="JPG, PNG, WebP (max 5MB)"
      maxSize={5 * 1024 * 1024}
      compress={true}
      onFileSelect={(file) => console.log('Selected:', file)}
      onSuccess={(result) => {
        console.log('Upload successful:', result);
        setImageUrl(result.base64);
      }}
      onError={(error) => console.error('Upload failed:', error)}
    />
  );
}
```

**Props:**
- `accept`: File type filter (default: "image/*")
- `multiple`: Allow multiple files (default: false)
- `variant`: "default" (full), "compact" (condensed), or "minimal" (simple)
- `label`: Display label (default: "Upload File")
- `description`: Help text
- `maxSize`: Maximum file size in bytes
- `compress`: Compress before upload (default: true)
- `showToast`: Show notification (default: true)
- `onFileSelect`: Callback when file selected
- `onFilesSelect`: Callback for multiple files
- `onSuccess`: Success callback with UploadResult
- `onError`: Error callback

**UploadResult:**
```typescript
{
  base64?: string;      // Data URL for immediate preview
  url?: string;         // URL after server upload
  size: number;         // File size in bytes
  type: string;         // MIME type
  name: string;         // Original filename
}
```

### ImageUploadModal

Modal for image upload with preview and rotation.

```tsx
import { useState } from 'react';
import { ImageUploadModal } from '@/components/ImageUploadModal';

export default function ProfilePage() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleImageUpload = async (base64: string, file: File) => {
    // Send to server
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base64,
        name: file.name,
        type: file.type,
      }),
    });

    const data = await response.json();
    console.log('Upload result:', data);
    // Update profile picture
  };

  return (
    <>
      <button onClick={() => setIsModalOpen(true)}>
        Change Profile Picture
      </button>

      <ImageUploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpload={handleImageUpload}
        title="Update Profile Picture"
        description="Choose and crop your profile picture"
        aspectRatio={1} // Square
        maxSize={5 * 1024 * 1024}
      />
    </>
  );
}
```

**Props:**
- `isOpen`: Modal visibility (required)
- `onClose`: Close callback (required)
- `onUpload`: Upload callback with (base64, file) (required)
- `title`: Modal title
- `description`: Modal description
- `maxSize`: Max file size
- `aspectRatio`: Image aspect ratio (e.g., 1 for square, 16/9)
- `size`: Modal size ("sm", "md", "lg")

## Hooks

### useFileUpload

Single file upload with state management.

```tsx
import { useFileUpload } from '@/hooks/useFileUpload';

export default function ImageUploader() {
  const { isLoading, progress, error, result, uploadImage, reset } =
    useFileUpload({
      maxSize: 5 * 1024 * 1024,
      compress: true,
      showToast: true,
      onSuccess: (result) => console.log('Done!', result),
      onError: (err) => console.error('Failed:', err),
    });

  const handleFileSelect = async (file: File) => {
    try {
      const result = await uploadImage(file);
      console.log('Uploaded:', result.base64);
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  return (
    <div>
      {error && <p className="text-red-600">{error.message}</p>}
      {isLoading && <p>Uploading... {progress}%</p>}
      {result && <p>✓ {result.name}</p>}
      <button onClick={() => handleFileSelect(file)}>Upload</button>
      {result && <button onClick={reset}>Clear</button>}
    </div>
  );
}
```

**Returns:**
- `isLoading`: Upload in progress
- `progress`: Progress percentage (0-100)
- `error`: Error object if failed
- `file`: Current file being uploaded
- `result`: Successful upload result
- `uploadFile(file)`: Upload any file
- `uploadImage(file)`: Upload as image (with compression)
- `uploadGenericFile(file)`: Upload generic file
- `reset()`: Clear state
- `cancel()`: Abort upload

### useMultipleFileUpload

Multiple file uploads with batch operations.

```tsx
import { useMultipleFileUpload } from '@/hooks/useFileUpload';

export default function MultiUploader() {
  const { isLoading, progress, results, uploadFiles, reset } =
    useMultipleFileUpload({
      maxSize: 10 * 1024 * 1024,
      onSuccess: (results) => console.log('All done!', results),
    });

  const handleFilesSelect = async (files: File[]) => {
    try {
      const results = await uploadFiles(files);
      console.log('Uploaded:', results.length, 'files');
    } catch (err) {
      console.error('Upload failed:', err);
    }
  };

  return (
    <div>
      <input
        type="file"
        multiple
        onChange={(e) => handleFilesSelect(Array.from(e.target.files || []))}
      />
      {isLoading && <p>Uploading {progress.toFixed(0)}%...</p>}
      <p>Uploaded: {results.length} files</p>
    </div>
  );
}
```

**Returns:**
- `isLoading`: Upload in progress
- `progress`: Overall progress
- `files`: Files being uploaded
- `results`: Array of successful uploads
- `error`: Error if occurred
- `uploadFiles(files)`: Upload multiple files
- `reset()`: Clear state

### useDragDropUpload

Drag-and-drop file upload.

```tsx
import { useDragDropUpload } from '@/hooks/useFileUpload';

export default function DragDropUpload() {
  const {
    isDragging,
    isLoading,
    progress,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useDragDropUpload({
    maxSize: 5 * 1024 * 1024,
  });

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`border-2 border-dashed p-8 rounded ${
        isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
      }`}
    >
      <p>Drag files here</p>
      {isLoading && <p>{progress}%</p>}
    </div>
  );
}
```

**Returns:**
- `isDragging`: Dragging over drop zone
- `isLoading`: Upload in progress
- `progress`: Progress percentage
- All properties from `useFileUpload`
- `handleDragOver`: Drag over handler
- `handleDragLeave`: Drag leave handler
- `handleDrop`: Drop handler

## Utility Functions

### handleImageUpload

Upload image with optional compression.

```tsx
import { handleImageUpload } from '@/lib/uploadHandler';

const result = await handleImageUpload(file, {
  maxSize: 5 * 1024 * 1024,
  compress: true,
  onProgress: (progress) => console.log(`${progress}%`),
});

console.log(result.base64); // Data URL
console.log(result.size); // Compressed size
```

### handleFileUpload

Upload generic file without compression.

```tsx
import { handleFileUpload } from '@/lib/uploadHandler';

const result = await handleFileUpload(file, {
  maxSize: 10 * 1024 * 1024,
  onProgress: (progress) => console.log(`${progress}%`),
});
```

### validateFile

Validate file before upload.

```tsx
import { validateFile } from '@/lib/uploadHandler';

const validation = validateFile(file, {
  maxSize: 5 * 1024 * 1024,
  allowedTypes: ['image/jpeg', 'image/png'],
});

if (!validation.valid) {
  console.error(validation.error);
}
```

### selectFiles

Trigger file picker dialog.

```tsx
import { selectFiles } from '@/lib/uploadHandler';

const files = await selectFiles({
  accept: 'image/*',
  multiple: true,
});

console.log('Selected:', files);
```

### formatFileSize

Format bytes to human-readable size.

```tsx
import { formatFileSize } from '@/lib/uploadHandler';

console.log(formatFileSize(5242880)); // "5 MB"
console.log(formatFileSize(1024)); // "1 KB"
```

## API Endpoint

### POST /api/upload

Upload file to server.

**Request:**
```json
{
  "base64": "data:image/jpeg;base64,...",
  "name": "photo.jpg",
  "type": "image/jpeg"
}
```

**Response (Success):**
```json
{
  "url": "/uploads/photo_1234567890.jpg",
  "name": "photo.jpg",
  "type": "image/jpeg",
  "size": 245000,
  "filename": "photo_1234567890.jpg"
}
```

**Response (Error):**
```json
{
  "error": "File too large. Maximum: 10.00MB",
  "code": "VALIDATION_REQUIRED"
}
```

### DELETE /api/upload

Delete uploaded file.

**Query:**
```
?filename=photo_1234567890.jpg
```

**Response:**
```json
{
  "success": true,
  "filename": "photo_1234567890.jpg"
}
```

## Database Models

### User Model Update

```typescript
{
  // ... existing fields
  profileImage: {
    type: String,      // URL to uploaded image
    default: null,
    required: false,
  },
}
```

### Message Model Update

```typescript
{
  // ... existing fields
  attachments: [
    {
      url: String,      // Upload URL
      type: String,     // MIME type
      name: String,     // Original filename
      size: Number,     // File size in bytes
    },
  ],
}
```

## Usage Examples

### Profile Picture Upload

```tsx
import { useState } from 'react';
import { ImageUploadModal } from '@/components/ImageUploadModal';
import { useErrorHandler } from '@/hooks/useErrorHandler';

export default function ProfileSettings() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const { handleError } = useErrorHandler();

  const handleUpload = async (base64: string, file: File) => {
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64,
          name: file.name,
          type: file.type,
        }),
      });

      if (!res.ok) throw new Error('Upload failed');

      const data = await res.json();
      setProfileImage(data.url);

      // Update user profile
      await fetch('/api/users/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileImage: data.url }),
      });

      setIsModalOpen(false);
    } catch (err) {
      handleError(err, { showToast: true });
    }
  };

  return (
    <div>
      <img
        src={profileImage || '/default-avatar.png'}
        alt="Profile"
        className="w-32 h-32 rounded-full"
      />
      <button onClick={() => setIsModalOpen(true)}>Change Picture</button>

      <ImageUploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpload={handleUpload}
        aspectRatio={1}
      />
    </div>
  );
}
```

### Message with Attachment

```tsx
import { useFileUpload } from '@/hooks/useFileUpload';

export default function ChatInput() {
  const { uploadImage, result } = useFileUpload();
  const [message, setMessage] = useState('');

  const handleSendWithAttachment = async (file: File) => {
    const uploadResult = await uploadImage(file);

    // Send message with attachment
    await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        attachments: [
          {
            url: uploadResult.url,
            type: uploadResult.type,
            name: uploadResult.name,
            size: uploadResult.size,
          },
        ],
      }),
    });
  };

  return (
    <div>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Type message..."
      />
      <input
        type="file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleSendWithAttachment(file);
        }}
      />
    </div>
  );
}
```

### Batch Image Upload

```tsx
import { FileUploadInput } from '@/components/FileUploadInput';

export default function GalleryUpload() {
  const handleMultipleSelect = async (files: File[]) => {
    for (const file of files) {
      // Process each file
      const data = new FormData();
      data.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: data,
      });

      const result = await res.json();
      console.log('Uploaded:', result.url);
    }
  };

  return (
    <FileUploadInput
      multiple={true}
      onFilesSelect={handleMultipleSelect}
      variant="compact"
      label="Upload Gallery"
    />
  );
}
```

## Best Practices

1. **Always validate files** before upload
   - Check file type
   - Verify file size limits
   - Reject suspicious files

2. **Show progress** for large files
   - Prevents user thinking upload failed
   - Improves perceived performance

3. **Compress images** before upload
   - Reduces bandwidth and storage
   - Faster loading on client
   - Better for mobile users

4. **Handle errors gracefully**
   - Show user-friendly messages
   - Provide retry option
   - Log errors for debugging

5. **Secure uploads**
   - Validate on server
   - Use unique filenames
   - Store in separate directory
   - Implement CORS properly

6. **Optimize storage**
   - Clean up old uploads
   - Use CDN for static files
   - Consider cloud storage (S3, etc)

7. **Mobile optimization**
   - Compress more aggressively
   - Show progress clearly
   - Support image selection from gallery
   - Handle slow connections

## Performance Targets

- **Small images** (<1MB): <500ms upload
- **Medium images** (1-5MB): <2s with compression
- **Large files** (5-10MB): <5s
- **Compression ratio**: 60-80% size reduction
- **Bundle size**: <150KB for components

## Testing Checklist

- [ ] Upload single image with preview
- [ ] Upload multiple files
- [ ] Drag-drop file upload
- [ ] File size validation error
- [ ] File type validation error
- [ ] Progress tracking accuracy
- [ ] Cancel upload functionality
- [ ] Error retry mechanism
- [ ] Mobile device upload
- [ ] Network error handling
- [ ] Image compression verification
- [ ] Database record creation
- [ ] API endpoint validation
- [ ] Success notifications
- [ ] Error notifications

## Troubleshooting

### "File too large" error
- Check maxSize parameter
- Reduce file size or compress
- Verify server limits

### Upload progress stuck
- Check network connection
- Verify server endpoints
- Review browser console

### Image quality poor after compression
- Increase quality parameter (0.9 instead of 0.8)
- Reduce resize dimensions
- Use WebP for better compression

### CORS errors
- Configure CORS in next.config.ts
- Verify API endpoint domain
- Check request headers

### Database attachment not saved
- Ensure schema has attachments field
- Verify attachment object structure
- Check database connection

## Future Enhancements

1. **Image Cropping**
   - Advanced crop tool
   - Preset crop ratios
   - Custom dimensions

2. **File Previews**
   - Document thumbnails
   - Video preview generation
   - Code file syntax highlighting

3. **Batch Processing**
   - Parallel uploads
   - Resume failed uploads
   - Batch operations

4. **Storage Options**
   - AWS S3 integration
   - Google Cloud Storage
   - Cloudinary API
   - Local vs cloud toggle

5. **Advanced Validation**
   - EXIF data handling
   - Malware scanning
   - Duplicate detection
   - File integrity verification

6. **Performance**
   - Lazy loading uploads
   - Partial file uploads
   - Chunk-based processing
   - Automatic retry logic
